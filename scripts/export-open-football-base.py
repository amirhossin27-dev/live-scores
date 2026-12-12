"""Convert the pinned OpenFootballBase release to league-sized browser snapshots."""

import argparse
import hashlib
import json
from pathlib import Path
import re
from shutil import copyfileobj
import tarfile
from tempfile import TemporaryDirectory
from urllib.request import urlopen

import duckdb


RELEASE = "data-1.46.2"
REPOSITORY = "https://github.com/florentfougeres/OpenFootballBase-Data"
ARCHIVE_HASH = "44f2429f703074a7a0f8b8d4e131b4f7c38f207609072bcbb732e0894ed6ad7f"
SEASON = "2026/27"
LEAGUES = {"DEU-BL": "ger.1", "DEU-B2": "ger.2"}
OUTPUT = Path(__file__).resolve().parents[1] / "public/data/open-football-base/v1"


def file_hash(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def source_page(language, title, revision):
    if not language or not title or not revision or not re.fullmatch(r"[a-z-]+", language):
        return None
    return {"title": title, "url": f"https://{language}.wikipedia.org/w/index.php?oldid={revision}"}


def load_tables(archive, directory, db):
    with tarfile.open(archive, "r:gz") as release:
        manifest = json.load(release.extractfile("manifest.json"))
        season = manifest["seasons"][SEASON]["files"]
        tables = {name: season[name] for name in ("squad", "club_season")}
        tables.update({name: manifest["tables"][name] for name in ("club", "player_profile", "birth", "career")})
        for name, entry in tables.items():
            path = directory / f"{name}.parquet"
            with release.extractfile(entry["path"]) as source, path.open("wb") as target:
                copyfileobj(source, target)
            if file_hash(path) != entry["sha256"]:
                raise ValueError(f"Checksum mismatch for {entry['path']}")
            db.read_parquet(str(path)).create_view(name)
    return manifest["generated_at"]


def export_league(db, league, slug, generated_at):
    squads = db.execute("""
        SELECT s.club, s.player, NULLIF(s.player_qid, ''), s.shirt_number, s.position, s.nationality,
               s.confidence = 'attested', s.stint, s.stint_date,
               b.birth_date, p.birth_place, p.height_cm, s.source_lang, s.source_title, s.source_revid
        FROM squad s
        LEFT JOIN birth b ON b.player_qid = NULLIF(s.player_qid, '') AND b.precision = 11
        LEFT JOIN player_profile p ON p.player_qid = NULLIF(s.player_qid, '')
        WHERE s.competition = ?
        ORDER BY s.club, s.shirt_number NULLS LAST, s.player, s.player_qid
    """, [league]).fetchall()
    careers = db.execute("""
        SELECT c.player_qid, c.years_raw, c.club_name, c.loan, c.source_lang, c.source_title, c.source_revid
        FROM career c
        WHERE c.player_qid IN (SELECT player_qid FROM squad WHERE competition = ? AND player_qid <> '')
          AND c.club_name <> ''
        ORDER BY c.player_qid, c.seq DESC
    """, [league]).fetchall()
    history = {}
    for qid, years, club, loan, lang, title, rev in careers:
        history.setdefault(qid, []).append({"years": years, "club": club, "loan": loan, "source": source_page(lang, title, rev)})

    players = {}
    for club, name, qid, shirt, position, nationality, attested, stint, stint_date, birth, birthplace, height, lang, title, rev in squads:
        players.setdefault(club, []).append({
            "name": name, "qid": qid, "shirt": shirt,
            "position": position if position in ("GK", "DF", "MF", "FW") else None, "nationality": nationality,
            "attested": bool(attested), "stint": stint, "stintDate": stint_date, "birthDate": birth,
            "birthPlace": birthplace, "heightCm": height, "career": history.get(qid, []),
            "source": source_page(lang, title, rev),
        })

    rows = db.execute("""
        SELECT s.club, c.wikidata_qid, c.name_local, c.name_en, c.stadium, c.founded,
               s.source_lang, s.source_title, s.source_revid
        FROM club_season s
        JOIN club c ON c.wikipedia_title = s.club AND c.has_squads
        WHERE s.competition = ?
        ORDER BY s.club, c.wikidata_qid
    """, [league]).fetchall()
    clubs = [{
        "name": name, "qid": qid, "names": list(dict.fromkeys(filter(None, (name_local, name_en)))),
        "stadium": stadium, "founded": founded, "players": players.get(name, []),
        "source": source_page(lang, title, rev),
    } for name, qid, name_local, name_en, stadium, founded, lang, title, rev in rows]
    if not clubs or not any(player["qid"] and player["attested"] for squad in players.values() for player in squad):
        raise ValueError(f"No identified clubs and players for {league}")
    payload = {
        "season": SEASON, "generatedAt": generated_at, "release": f"{REPOSITORY}/releases/tag/{RELEASE}",
        "license": "https://creativecommons.org/licenses/by-sa/4.0/", "clubs": clubs,
    }
    destination = OUTPUT / f"{slug}-{SEASON[:4]}.json"
    destination.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{destination.name}: {len(clubs)} clubs, {len(squads)} squad entries")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use an already downloaded copy of the pinned release")
    options = parser.parse_args()
    with TemporaryDirectory(prefix="live-scores-open-football-base-") as temp, duckdb.connect() as db:
        directory = Path(temp)
        archive = options.archive
        if archive is None:
            archive = directory / "openfootballbase-data.tar.gz"
            url = f"{REPOSITORY}/releases/download/{RELEASE}/openfootballbase-data.tar.gz"
            with urlopen(url, timeout=60) as source, archive.open("wb") as target:
                copyfileobj(source, target)
        if file_hash(archive) != ARCHIVE_HASH:
            raise ValueError(f"Checksum mismatch for {RELEASE}")
        generated_at = load_tables(archive, directory, db)
        OUTPUT.mkdir(parents=True, exist_ok=True)
        for league, slug in LEAGUES.items():
            export_league(db, league, slug, generated_at)


if __name__ == "__main__":
    main()
