using System.Net;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Standalone.Api.Services;

var failed = 0;
await Run("PDC scores come from the shared Worker and keep the legs and flag codes", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        Equal("/api/sports/scores?competitions=darts/pdc-world&date=20261218", uri.PathAndQuery);
        return """
            {"date":"20261218","competitions":[{"id":"darts/pdc-world","name":"PDC","matches":[
            {"id":"89458","start":"2026-12-18T22:00:00Z","status":"live","statusText":"",
             "darts":{"round":1,"legs":[[3,2],[2,1]],"flags":["ie","cn"]}}]}],"failed":[]}
            """;
    }));
    var board = await new SportsService(http, cache).GetScoresAsync([SportsService.PdcId], "20261218", CancellationToken.None);
    var darts = board.Competitions.Single().Matches.Single().Darts!;
    Equal("ie", darts.Flags[0]);
    Equal(2, darts.Legs[1][0]);
});
const string summary = """
    {"header":{"competitions":[{"id":"42","date":"2026-12-06T14:30Z","competitors":[
        {"homeAway":"home","team":{"displayName":"Schalke 04"},"score":"1"},
        {"homeAway":"away","team":{"displayName":"Borussia Dortmund"},"score":"2"}]}]}}
    """;
foreach (var status in new[] { HttpStatusCode.Forbidden, HttpStatusCode.ServiceUnavailable })
await Run($"HTTP {(int)status} uses the alternate ESPN summary and caches the result", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var hosts = new List<string>();
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        Equal("/apis/site/v2/sports/soccer/ger.1/summary?event=42", uri.PathAndQuery);
        hosts.Add(uri.Host);
        return uri.Host == "site.web.api.espn.com" ? summary : null;
    }, status));
    var service = new SportsService(http, cache);
    for (var i = 0; i < 2; i++)
    {
        var details = await service.GetMatchAsync("soccer/ger.1", "42", CancellationToken.None);
        Equal("Borussia Dortmund", details?.Away.Name);
    }
    Equal("site.api.espn.com,site.web.api.espn.com", string.Join(",", hosts));
});
await Run("a rate limit does not cause a second request to ESPN", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var requests = 0;
    using var http = new HttpClient(new FixtureHandler(_ => { requests++; return null; }, HttpStatusCode.TooManyRequests));
    var service = new SportsService(http, cache);
    Equal(null, await service.GetMatchAsync("soccer/ger.1", "42", CancellationToken.None));
    Equal(1, requests);
});
await Run("a failed match can be retried immediately without accepting another event", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var requests = 0;
    using var http = new HttpClient(new FixtureHandler(_ => ++requests switch
    {
        1 => "not json",
        2 => summary.Replace("42", "43"),
        _ => summary,
    }));
    var service = new SportsService(http, cache);
    Equal(null, await service.GetMatchAsync("soccer/ger.1", "42", CancellationToken.None));
    Equal(2, requests);
    Equal("42", (await service.GetMatchAsync("soccer/ger.1", "42", CancellationToken.None))?.Id);
    Equal(3, requests);
});
await Run("canceling a match stops the fallback and does not cache the failure", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var stop = new CancellationTokenSource();
    var requests = 0;
    using var http = new HttpClient(new FixtureHandler(_ =>
    {
        if (++requests > 1) return summary;
        stop.Cancel();
        throw new TaskCanceledException();
    }));
    var service = new SportsService(http, cache);
    try
    {
        await service.GetMatchAsync("soccer/ger.1", "42", stop.Token);
        throw new Exception("Expected cancellation");
    }
    catch (OperationCanceledException) when (stop.IsCancellationRequested) { }
    Equal(1, requests);
    Equal("42", (await service.GetMatchAsync("soccer/ger.1", "42", CancellationToken.None))?.Id);
});

await Run("a live table uses the alternate ESPN standings and scoreboard when the primary host returns 403", async () =>
{
    const string standings = """
        {"season":{"displayName":"2026-27"},"standings":{"entries":[
          {"team":{"displayName":"Schalke 04"},"stats":[{"name":"rank","value":1}]},
          {"team":{"displayName":"Borussia Dortmund"},"stats":[{"name":"rank","value":2}]}]}}
        """;
    const string scoreboard = """
        {"events":[{"id":"42","status":{"type":{"state":"in","shortDetail":"63'"}},"competitions":[{"competitors":[
          {"homeAway":"home","team":{"displayName":"Schalke 04"},"score":"1"},
          {"homeAway":"away","team":{"displayName":"Borussia Dortmund"},"score":"2"}]}]}]}
        """;
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var requests = new List<Uri>();
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        requests.Add(uri);
        if (uri.Host == "site.api.espn.com") return null;
        Equal("site.web.api.espn.com", uri.Host);
        return uri.AbsolutePath switch
        {
            "/apis/v2/sports/soccer/ger.1/standings" => standings,
            "/apis/site/v2/sports/soccer/ger.1/scoreboard" => scoreboard,
            _ => throw new Exception($"Unexpected request {uri}"),
        };
    }, HttpStatusCode.Forbidden));
    var service = new SportsService(http, cache);

    for (var i = 0; i < 2; i++)
    {
        var result = await service.GetStandingsAsync("soccer/ger.1", null, CancellationToken.None);
        var table = result?.Table ?? throw new Exception("Expected a Bundesliga table");
        Equal("2026-27", result!.Season);
        Equal(true, table.Live);
        var leader = table.Groups[0].Rows[0];
        Equal("Borussia Dortmund", leader.Name);
        Equal(new SportsLiveResult("2:1", "win", "63'"), leader.Live);
        Equal(1, leader.RankChange);
        Equal("3", leader.Values[^1]);
    }

    Equal(3, requests.Count(uri => uri.Host == "site.api.espn.com"));
    Equal(3, requests.Count(uri => uri.Host == "site.web.api.espn.com"));
});

await Run("match timeline keeps saved and missed penalties separate from goals and excludes shootouts", () =>
{
    var match = SportsService.ParseSummary("soccer/fifa.world", """
        {"header":{"competitions":[{"id":"1","date":"2022-12-10T19:00:00Z","competitors":[
            {"homeAway":"home","team":{"id":"1","displayName":"Home"}},
            {"homeAway":"away","team":{"id":"2","displayName":"Away"}}]}]},
         "keyEvents":[
            {"type":{"type":"penalty---scored"},"team":{"id":"1"},"clock":{"displayValue":"54'"}},
            {"type":{"type":"penalty---saved"},"team":{"id":"2"},"clock":{"displayValue":"70'"}},
            {"type":{"type":"penalty---missed"},"team":{"id":"1"},"clock":{"displayValue":"84'"},"participants":[{"athlete":{"displayName":"Harry Kane"}}]},
            {"type":{"type":"penalty---missed"},"team":{"id":"2"},"shootout":true}]}
        """);
    var events = match!.Events;
    Equal(3, events.Count);
    Equal("penalty", events[0].Kind);
    Equal("missed-penalty", events[1].Kind);
    Equal("away", events[1].Side);
    Equal(new SportsEvent("missed-penalty", "84'", "home", "Harry Kane", null), events[2]);
    return Task.CompletedTask;
});

await Run("match details merge coach dismissals from both sources in match order", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri => uri.AbsolutePath.Split('/').Last() switch
    {
        "summary" => """
            {"header":{"competitions":[{"id":"1","date":"2022-10-16T15:30:00Z","competitors":[
                {"homeAway":"home","team":{"id":"1","displayName":"Liverpool"}},
                {"homeAway":"away","team":{"id":"2","displayName":"Manchester City"}}]}]},
             "keyEvents":[
                {"type":{"type":"red-card"},"team":{"id":"2"},"clock":{"displayValue":"52'"},"participants":[{"athlete":{"displayName":"Away Coach"}}]},
                {"type":{"type":"yellow-card"},"team":{"id":"1"},"clock":{"displayValue":"89'"},"participants":[{"athlete":{"displayName":"Player"}}]}]}
            """,
        "matches" => """
            {"leagues":[{"matches":[{"id":"3901037","status":{"utcTime":"2022-10-16T15:30:00Z"},"home":{"name":"Liverpool"},"away":{"name":"Manchester City"}}]}]}
            """,
        "matchDetails" => """
            {"content":{"matchFacts":{"events":{"events":[
                {"type":"Card","card":"Red","time":52,"isHome":false,"nameStr":"Away Coach","cardDescription":{"localizedKey":"coach"}},
                {"type":"Card","card":"Red","time":86,"isHome":true,"player":{"id":78660,"name":"Jürgen Klopp"},"cardDescription":{"localizedKey":"coach"}},
                {"type":"Card","card":"Red","time":90,"isHome":true,"nameStr":"Unrelated Player"}]}}}}
            """,
        _ => throw new Exception($"Unexpected request {uri}"),
    }));
    var match = await new SportsService(http, cache, new FotMobService(http, cache)).GetMatchAsync("soccer/eng.1", "1", CancellationToken.None);
    var events = match!.Events;
    Equal(3, events.Count);
    Equal("Away Coach", events[0].Player);
    Equal("away", events[0].Side);
    Equal("Jürgen Klopp", events[1].Player);
    Equal("86'", events[1].Minute);
    Equal("home", events[1].Side);
    Equal("red", events[1].Kind);
    Equal("Player", events[2].Player);
    Equal(true, events[0].IsCoach && events[1].IsCoach);
    Equal(false, events[2].IsCoach);
});

await Run("Nations League loads zones and team ids for A, B, C and D", async () =>
{
    var result = await Standings();
    Equal(4, result!.Table!.Groups.Count);
    Equal("fotmob:championship_playoff", result.Table.Groups[0].Rows[0].ZoneKey);
    foreach (var group in result.Table.Groups.Skip(1)) Equal("fotmob:promotion", group.Rows[0].ZoneKey);
    Equal("fotmob:promotionqual", result.Table.Groups[1].Rows[1].ZoneKey);
    Equal("fotmob:promotionqual", result.Table.Groups[2].Rows[1].ZoneKey);
    Equal("fotmob:promotion", result.Table.Groups[3].Rows[1].ZoneKey);
    Equal(true, result.Table.Groups.SelectMany(group => group.Rows).All(row => row.TeamId is not null));
    Equal("espn", result.Table.Source);
});
await Run("Nations League fallback preserves all league group names", async () =>
{
    var result = await Standings(espnFails: true);
    Equal(4, result!.Table!.Groups.Count);
    Equal("League A, Grp. 1", result.Table.Groups[0].Name);
    Equal("League D, Grp. 1", result.Table.Groups[3].Name);
});
await Run("Nations League does not merge zones from a different season", async () =>
{
    var result = await Standings(otherSeason: true);
    Equal(null, result!.Table!.Groups[1].Rows[0].ZoneKey);
    Equal("fotmob:promotion", result.Table.Groups[2].Rows[0].ZoneKey);
});
await Run("one unavailable Nations League source keeps the other leagues usable", async () =>
{
    var result = await Standings(failedLeague: 9807);
    Equal(4, result!.Table!.Groups.Count);
    Equal(null, result.Table.Groups[1].Rows[0].ZoneKey);
    Equal("fotmob:promotion", result.Table.Groups[3].Rows[0].ZoneKey);
});
await Run("all FotMob table blocks retain their own qualification zones", () =>
{
    var table = FotMobService.ParseLeague(JsonSerializer.Serialize(new { table = new object[]
    {
        new { data = Part("Championship", "championship_playoff", "Championship playoff", "#2AD572", "France", "Germany") },
        new { data = Part("Relegation", "relegation", "Relegation", "#FF4646", "Malta", "Andorra") },
    } })).Table!;
    Equal(2, table.Groups.Count);
    Equal("Championship", table.Groups[0].Name);
    Equal("fotmob:relegation", table.Groups[1].Rows[0].ZoneKey);
    Equal(2, table.Zones.Count);
    return Task.CompletedTask;
});
await Run("parent legends label matching markers without marking unrelated overall tables", () =>
{
    var legend = new[] { new { title = "Promotion", tKey = "promotion", color = "#2AD572", indices = new[] { 0 } } };
    var table = FotMobService.ParseLeague(JsonSerializer.Serialize(new { table = new[] { new { data = new
    {
        legend,
        tables = new object[]
        {
            new { leagueName = "Group A", table = new { all = new[] { FmRow("France", 1, "#2AD572") } } },
            new { leagueName = "Overall", table = new { all = new[] { FmRow("Germany", 1, null) } } },
        },
    } } } })).Table!;
    Equal("fotmob:promotion", table.Groups[0].Rows[0].ZoneKey);
    Equal(null, table.Groups[1].Rows[0].ZoneKey);
    return Task.CompletedTask;
});
await Run("repeated source teams in conference and overall tables still get ids and zones", () =>
{
    var source = new SportsTable(["points"],
    [
        new("Conference", [Row("France", "1", "promotion"), Row("Germany", "2", null, 2)]),
        new("Overall", [Row("France", "1", null), Row("Germany", "2", null, 2)]),
    ], [new("#2AD572", new("promotion", "Promotion"), "promotion")], "fotmob");
    var target = source with { Source = "espn", Groups = source.Groups.Select(group => group with
    {
        Rows = group.Rows.Select(row => row with { TeamId = null, Zone = null, ZoneKey = null }).ToArray(),
    }).ToArray() };
    var attached = SportsService.AttachTeamIds(target, source);
    Equal("1", attached.Groups[0].Rows[0].TeamId);
    Equal("1", attached.Groups[1].Rows[0].TeamId);
    // Identical groups are ambiguous, so do not copy a conference rule into the overall table.
    Equal(null, SportsService.AttachQualificationZones(attached, "2026", source, "2026").Groups[1].Rows[0].ZoneKey);
    return Task.CompletedTask;
});
await Run("identical colours never conflate promotion and qualification", () =>
{
    var part = new
    {
        leagueName = "Group B",
        legend = new[]
        {
            new { title = "Promotion", tKey = "promotion", color = "#2AD572", indices = new[] { 0 } },
            new { title = "Promotion qualification", tKey = "promotionqual", color = "#2AD572", indices = new[] { 1 } },
        },
        table = new { all = new[] { FmRow("France", 1, "#2AD572"), FmRow("Germany", 2, "#2AD572") } },
    };
    var table = FotMobService.ParseLeague(JsonSerializer.Serialize(new { table = new[] { new { data = part } } })).Table!;
    Equal("fotmob:promotion", table.Groups[0].Rows[0].ZoneKey);
    Equal("fotmob:promotionqual", table.Groups[0].Rows[1].ZoneKey);
    return Task.CompletedTask;
});
await Run("World Cup qualifying aligns its tournament year with the source cycle", async () =>
{
    var result = await SourceStandings("soccer/fifa.worldq.uefa", "2026", "2025/2026", [
        Part("Group K", "world_cup", "World Cup", "#2AD572", "England", "Albania"),
    ]);
    Equal("fotmob:world_cup", result!.Table!.Groups[0].Rows[0].ZoneKey);
});
await Run("Argentina selects qualification places from the matching phase snapshot", async () =>
{
    var result = await SourceStandings("soccer/arg.1", "2026", "2026 - Clausura", [
        Part("Clausura Group A", "q1of8finals", "Qualification to 1/8 Finals", "#2AD572", "France", "Germany"),
        new { leagueName = "Apertura Group A", legend = Array.Empty<object>(), table = new { all = new[] {
            new { id = "France", name = "France", idx = 1, played = 8, wins = 8, draws = 0, losses = 0, scoresStr = "8-0", goalConDiff = 8, pts = 24 },
            FmRow("Germany", 2, null),
        } } },
    ]);
    Equal("fotmob:q1of8finals", result!.Table!.Groups[0].Rows[0].ZoneKey);
});
await Run("a different qualifying cycle never supplies current qualification places", async () =>
{
    var result = await SourceStandings("soccer/fifa.worldq.uefa", "2026", "2021/2022", [
        Part("Group K", "world_cup", "World Cup", "#2AD572", "England", "Albania"),
    ]);
    Equal(null, result!.Table!.Groups[0].Rows[0].ZoneKey);
});
await Run("partial sources never assign one country's id to a different country in another group", () =>
{
    var source = new SportsTable(["points"], [new("Group C", [Row("Northern Ireland", "123", null)])], [], "fotmob");
    var target = new SportsTable(["points"], [
        new("Group B", [Row("Republic of Ireland", "", null) with { TeamId = null }]),
        new("Group C", [Row("Northern Ireland", "", null) with { TeamId = null }]),
    ], [], "espn");
    var attached = SportsService.AttachTeamIds(target, source);
    Equal(null, attached.Groups[0].Rows[0].TeamId);
    Equal(null, attached.Groups[1].Rows[0].TeamId);
    return Task.CompletedTask;
});
await Run("form matches from Nations League B, C and D open the combined competition", async () =>
{
    foreach (var leagueId in new[] { 9807, 9808, 9809 })
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        using var http = new HttpClient(new FixtureHandler(uri =>
        {
            if (uri.AbsolutePath.EndsWith("/matchDetails")) return JsonSerializer.Serialize(new { general = new {
                matchId = "5181812", leagueId = 920747, parentLeagueId = leagueId, matchTimeUTCDate = "2026-09-24T18:45:00Z",
                homeTeam = new { name = "Austria" }, awayTeam = new { name = "Israel" },
            } });
            if (uri.AbsolutePath == "/apis/site/v2/sports/soccer/uefa.nations/scoreboard") return JsonSerializer.Serialize(new { events = new[] { new {
                id = "12345", date = "2026-09-24T18:45:00Z", competitions = new[] { new { competitors = new[] {
                    new { homeAway = "home", team = new { displayName = "Austria" } },
                    new { homeAway = "away", team = new { displayName = "Israel" } },
                } } },
            } } });
            throw new Exception($"Unexpected request {uri}");
        }));
        var link = await new SportsService(http, cache, new FotMobService(http, cache)).FindMatchAsync("5181812", CancellationToken.None);
        Equal("soccer/uefa.nations", link?.Competition);
        Equal("12345", link?.Match.Id);
    }
});
await Run("returning to the explicit current season keeps qualification aliases", async () =>
{
    foreach (var (competition, sourceSeason) in new[] {
        ("soccer/fifa.worldq.uefa", "2025/2026"), ("soccer/arg.1", "2026 - Clausura"),
    })
    {
        var result = await SourceStandings(competition, "2026", sourceSeason, [
            Part("Group A", "world_cup", "World Cup", "#2AD572", "France", "Germany"),
        ], "2026");
        Equal("fotmob:world_cup", result!.Table!.Groups[0].Rows[0].ZoneKey);
    }
});
await Run("a single Argentina phase with different statistics cannot supply yearly table rules", async () =>
{
    var result = await SourceStandings("soccer/arg.1", "2026", "2026 - Clausura", [
        new { leagueName = "Clausura Group A", legend = new[] { new { title = "Promotion", tKey = "promotion", color = "#2AD572", indices = new[] { 0 } } }, table = new { all = new[] {
            new { id = "France", name = "France", idx = 1, played = 8, wins = 8, draws = 0, losses = 0, scoresStr = "8-0", goalConDiff = 8, pts = 24 },
            FmRow("Germany", 2, null),
        } } },
    ]);
    Equal(null, result!.Table!.Groups[0].Rows[0].ZoneKey);
});
await Run("identical qualification rules across possible phases tolerate live snapshot differences", async () =>
{
    var result = await SourceStandings("soccer/arg.1", "2026", "2026 - Clausura", [
        new { leagueName = "Clausura Group A", legend = new[] { new { title = "Qualification to 1/8 Finals", tKey = "q1of8finals", color = "#2AD572", indices = new[] { 0 } } }, table = new { all = new[] {
            new { id = "France", name = "France", idx = 1, played = 8, wins = 8, draws = 0, losses = 0, scoresStr = "8-0", goalConDiff = 8, pts = 24 },
            FmRow("Germany", 2, null),
        } } },
        new { leagueName = "Apertura Group A", legend = new[] { new { title = "Qualification to 1/8 Finals", tKey = "q1of8finals", color = "#2AD572", indices = new[] { 0 } } }, table = new { all = new[] {
            new { id = "France", name = "France", idx = 1, played = 9, wins = 9, draws = 0, losses = 0, scoresStr = "9-0", goalConDiff = 9, pts = 27 },
            FmRow("Germany", 2, null),
        } } },
    ]);
    Equal("fotmob:q1of8finals", result!.Table!.Groups[0].Rows[0].ZoneKey);
});
static string Page(string pageProps) =>
    "<html><script type=\"application/json\" id=\"__NEXT_DATA__\">{\"props\":{\"pageProps\":" + pageProps + "}}</script></html>";

await Run("unavailable feeds still link a match to both clubs, their players and full profiles", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var playerRequests = 0;
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        if (uri.AbsolutePath.EndsWith("/summary")) return summary;
        if (uri.AbsolutePath.StartsWith("/api/data/")) return null;
        if (uri.AbsolutePath == "/players/123") playerRequests++;
        return uri.AbsolutePath switch
        {
            "/leagues/54" => Page("""
                {"details":{"id":54},"fixtures":{"allMatches":[
                    {"id":"101","status":{"utcTime":"2026-12-06T14:30Z"},"home":{"name":"Schalke","id":11},"away":{"name":"Dortmund","id":22}}]}}
                """),
            "/match/101" => Page("""
                {"general":{"matchId":101},"content":{"lineup":{
                    "homeTeam":{"starters":[{"id":123,"name":"Keeper","shirtNumber":1,"verticalLayout":{"x":0.5,"y":0.1}}]},
                    "awayTeam":{"starters":[{"id":456,"name":"Striker","verticalLayout":{"x":0.5,"y":0.9}}]}}}}
                """),
            "/teams/11" => Page("""
                {"fallback":{"team-11":{"details":{"id":11,"name":"Schalke"},
                    "squad":{"squad":[{"title":"keepers","members":[{"name":"Keeper","id":123}]}]},
                    "history":{"trophyList":[{"name":"Cup","seasonsWon":"2024"}]},
                    "transfers":{"data":{
                        "Players in":[{"name":"Keeper","playerId":123,"transferDate":"2026-09-01","toClubId":11,"fee":{"value":9000}}],
                        "Players out":[{"name":"Forward","transferDate":"2026-08-01","fromClubId":11}],
                        "Contract extension":[{"name":"Captain","transferDate":"2026-07-01","contractExtension":true}]}}}}}
                """),
            "/players/123" => Page("""
                {"data":{"id":123,"name":"Keeper","primaryTeam":{"teamName":"Schalke"},
                    "playerInformation":[{"translationKey":"transfer_value","value":{"numberValue":40000}}],
                    "statSeasons":[{"seasonName":"2026/2027","tournaments":[{"name":"Cup","tournamentId":209,"entryId":"0-1"}]}],
                    "careerHistory":{"careerItems":{"senior":{"seasonEntries":[{"team":"Schalke","seasonName":"2026/2027",
                        "tournamentStats":[{"leagueId":209,"appearances":"4","goals":"0","assists":"1","cleanSheets":"2"},
                                           {"leagueId":54,"appearances":"8","goals":"1"}]}]}}},
                    "recentMatches":[{"id":101,"matchDate":{"utcTime":"2026-12-06T14:30Z"},"leagueId":54},
                                     {"id":99,"matchDate":{"utcTime":"2026-04-04T14:30Z"},"leagueId":54}]}}
                """),
            _ => throw new Exception($"Unexpected request {uri}"),
        };
    }, HttpStatusCode.Unauthorized));
    var source = new FotMobService(http, cache);
    var match = await new SportsService(http, cache, source).GetMatchAsync("soccer/ger.1", "42", default);
    Equal("11", match!.HomeTeamId);
    Equal("22", match.AwayTeamId);
    Equal(2, match.Lineups.Count);
    Equal("123", match.Lineups[0].Starters.Single().ProfileId);
    Equal("456", match.Lineups[1].Starters.Single().ProfileId);
    var club = await source.GetTeamAsync(match.HomeTeamId!, default);
    Equal("Cup", club!.Trophies.Single().Competition);
    Equal("in,out,extension", string.Join(',', club.Transfers.Select(item => item.Direction)));
    Equal(9000L, club.Transfers[0].Fee);
    var id = club.Squad.Single().Members.Single().Id;
    var player = await source.GetPlayerAsync(id, CancellationToken.None);
    Equal(40000L, player!.MarketValue);
    Equal("Schalke", player.Team);
    var stats = (await source.GetPlayerSeasonAsync(id, "0-1", default))!.ToDictionary(stat => stat.Key, stat => stat.Value);
    Equal("4", stats["matches_uppercase"]);
    Equal("0", stats["goals"]);
    Equal("2", stats["clean_sheets"]);
    Equal(false, stats.ContainsKey("red_cards"));
    Equal("101", (await source.GetPlayerMatchesAsync(id, "2026/27", default))!.Single().Id);
    Equal(null, await source.GetPlayerMatchesAsync(id, "2025/26", default));
    Equal(1, playerRequests);
});
await Run("wrong ids and missing or malformed public page records never supply another profile", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri => uri.AbsolutePath switch
    {
        "/players/123" => Page("""{"data":{"id":999,"name":"Other"}}"""),
        "/teams/11" => Page("""{"fallback":{"team-11":{"details":{"id":22,"name":"Other"}}}}"""),
        "/players/456" => Page("broken"),
        "/teams/22" => "<html>Unavailable</html>",
        _ => null,
    }));
    var source = new FotMobService(http, cache);
    Equal(null, await source.GetPlayerAsync("123", CancellationToken.None));
    Equal(null, await source.GetTeamAsync("11", default));
    Equal(null, await source.GetPlayerAsync("456", CancellationToken.None));
    Equal(null, await source.GetTeamAsync("22", default));
});
const string leaders = """
    {"league":{"slug":"ger.1"},"season":{"displayName":"2026-27 German Bundesliga"},"stats":[
      {"name":"goalsLeaders","leaders":[
        {"value":9.0,"athlete":{"id":"11","displayName":"First","team":{"displayName":"Club","logos":[{"href":"https://a.espncdn.com/club.png"}]}}},
        {"value":4.0,"athlete":{"id":"12","displayName":"Second"}}]},
      {"name":"assistsLeaders","leaders":[
        {"value":8.0,"athlete":{"id":"13","displayName":"Third","statistics":[{"name":"totalGoals","value":0.0},{"name":"goalAssists","value":8.0}]}},
        {"value":3.0,"athlete":{"id":"11","displayName":"First"}}]}]}
    """;
await Run("scorers fall back to both ESPN rankings, merging players and preserving zero and unknown counts", async () =>
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    var requests = 0;
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        if (uri.Host == "www.fotmob.com") return null;
        Equal("/apis/site/v2/sports/soccer/ger.1/statistics", uri.PathAndQuery);
        requests++;
        return leaders;
    }, HttpStatusCode.Unauthorized));
    var service = new SportsService(http, cache, new FotMobService(http, cache));
    var result = await service.GetScorersAsync("soccer/ger.1", "2026-27", default);
    Equal("espn", result?.Source);
    Equal("2026/2027", result?.Season);
    Equal(3, result?.Players.Count);
    var first = result!.Players[0];
    Equal("espn:11", first.Id);
    Equal(false, first.HasProfile);
    Equal(null, first.TeamId);
    Equal("https://a.espncdn.com/club.png", first.TeamLogo);
    Equal(12, first.Scorings);
    Equal(null, result.Players[1].Assists);
    Equal(null, result.Players[1].Scorings);
    Equal(0, result.Players[2].Goals);
    Equal(8, result.Players[2].Scorings);
    Equal(null, await service.GetScorersAsync("soccer/ger.1", "2025/2026", default));
    Equal(1, requests);
});
await Run("an unrelated league or missing ESPN statistics cannot hide a scorer outage", async () =>
{
    foreach (var feed in new[] { leaders.Replace("ger.1", "eng.1"), leaders.Replace("leaders", "other"), "not json" })
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        using var http = new HttpClient(new FixtureHandler(uri => uri.Host == "www.fotmob.com" ? null : feed));
        var service = new SportsService(http, cache, new FotMobService(http, cache));
        Equal(null, await service.GetScorersAsync("soccer/ger.1", null, default));
    }
});
await PlayoffTests.Run(Run);
await Run("German TV rights name the channels of each kick-off slot and of each competition", () =>
{
    foreach (var (competition, start, channels, selected) in new[]
    {
        ("soccer/ger.1", "2026-12-11T19:30:00Z", "Sky,WOW", "RTL"),
        ("soccer/ger.1", "2026-12-18T19:30:00Z", "Sky,WOW,Sat.1,Joyn", ""),
        ("soccer/ger.1", "2026-12-19T14:30:00Z", "Sky,WOW,DAZN (Konferenz)", "RTL"),
        // summer time: 13:30 UTC is 15:30 in Germany as well
        ("soccer/ger.1", "2026-09-12T13:30:00Z", "Sky,WOW,DAZN (Konferenz)", "RTL"),
        ("soccer/ger.1", "2026-12-19T17:30:00Z", "Sky,WOW", "RTL"),
        ("soccer/ger.1", "2026-12-20T14:30:00Z", "DAZN", ""),
        ("soccer/ger.1", "2027-01-12T19:30:00Z", "Sky,WOW,DAZN (Konferenz)", ""),
        ("soccer/ger.2", "2026-12-19T12:00:00Z", "Sky,WOW", ""),
        ("soccer/ger.2", "2026-12-19T19:30:00Z", "Sky,WOW,RTL+", "RTL,Nitro"),
        ("soccer/ger.dfb_pokal", "2027-02-02T19:45:00Z", "Sky,WOW,RTL+", "ARD,ZDF,RTL"),
        ("soccer/uefa.champions", "2027-01-19T20:00:00Z", "", "DAZN,Prime Video"),
        ("soccer/uefa.champions", "2027-01-20T20:00:00Z", "DAZN", ""),
        ("soccer/uefa.champions", "2027-06-05T16:00:00Z", "DAZN,ZDF", ""),
        ("soccer/uefa.europa", "2027-01-21T20:00:00Z", "RTL+", "Sky,RTL,Nitro"),
        ("soccer/eng.1", "2026-12-20T14:00:00Z", "Sky,WOW", ""),
        ("soccer/esp.1", "2026-12-20T20:00:00Z", "DAZN", ""),
        ("soccer/ned.1", "2026-12-20T13:30:00Z", "Sportdigital", ""),
    })
    {
        var germany = SportsTvRights.ForGermany(competition, DateTimeOffset.Parse(start), "Home", "Away");
        Equal($"{competition} {start}: {channels} | {selected}",
            $"{competition} {start}: {string.Join(',', germany!.Channels)} | {string.Join(',', germany.Selected ?? [])}");
    }

    return Task.CompletedTask;
});
await Run("German TV rights separate the matches of the German national team", () =>
{
    var start = DateTimeOffset.Parse("2026-11-14T19:45:00Z");
    Equal("ARD,ZDF,RTL", string.Join(',', SportsTvRights.ForGermany("soccer/uefa.nations", start, "Netherlands", "Germany")!.Selected!));
    Equal("DAZN", string.Join(',', SportsTvRights.ForGermany("soccer/uefa.nations", start, "Spain", "Croatia")!.Channels));
    Equal("ARD,ZDF,RTL", string.Join(',', SportsTvRights.ForGermany("soccer/fifa.friendly", start, "Germany", "Japan")!.Selected!));
    Equal(null, SportsTvRights.ForGermany("soccer/fifa.friendly", start, "Spain", "Japan"));
    return Task.CompletedTask;
});
await Run("German TV rights are not claimed outside their term or for unknown competitions", () =>
{
    Equal(null, SportsTvRights.ForGermany("soccer/ger.1", DateTimeOffset.Parse("2025-12-20T14:30:00Z"), "Home", "Away"));
    Equal(null, SportsTvRights.ForGermany("soccer/uefa.champions", DateTimeOffset.Parse("2027-09-15T19:00:00Z"), "Home", "Away"));
    Equal("DAZN", string.Join(',', SportsTvRights.ForGermany("soccer/ger.1", DateTimeOffset.Parse("2028-12-17T14:30:00Z"), "Home", "Away")!.Channels));
    Equal(null, SportsTvRights.ForGermany("soccer/mex.1", DateTimeOffset.Parse("2026-12-19T14:30:00Z"), "Home", "Away"));
    return Task.CompletedTask;
});
await Run("German channels stay known when FotMob refuses the TV listing", async () =>
{
    var result = await Broadcasts(_ => null);
    Equal("DE,US", string.Join(',', result.Countries.Select(country => country.Country)));
    Equal("DAZN", string.Join(',', result.Countries[0].Channels));
    Equal("Fandango", string.Join(',', result.Countries[1].Channels));
    Equal("TV-Rechte,ESPN", string.Join(',', result.Sources));
});
await Run("FotMob's listing of the match takes precedence over the TV rights", async () =>
{
    var result = await Broadcasts(uri => uri.AbsolutePath.EndsWith("/matches")
        ? JsonSerializer.Serialize(new { leagues = new[] { new { matches = new[] { new
            { id = "7", status = new { utcTime = "2026-12-20T14:30:00Z" }, home = new { name = "Freiburg" }, away = new { name = "Stuttgart" } } } } } })
        : uri.Query.EndsWith("countryCode=DE") ? """{"name":"DAZN 1"}""" : "{}");
    Equal("DE,AT,CH,GB,US", string.Join(',', result.Countries.Select(country => country.Country)));
    Equal("DAZN 1", string.Join(',', result.Countries[0].Channels));
    Equal("FotMob,ESPN", string.Join(',', result.Sources));
});

Environment.ExitCode = failed > 0 ? 1 : 0;

async Task Run(string name, Func<Task> test)
{
    try { await test(); Console.WriteLine($"PASS {name}"); }
    catch (Exception error) { failed++; Console.Error.WriteLine($"FAIL {name}: {error.Message}"); }
}
static void Equal<T>(T expected, T actual)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual)) throw new Exception($"Expected {expected ?? (object)"null"}, got {actual ?? (object)"null"}");
}
static SportsTableRow Row(string name, string id, string? zone, int rank = 1) => new(rank, name, null, ["3"], zone is null ? null : "#2AD572", TeamId: id, ZoneKey: zone);
static object FmRow(string name, int rank, string? color) => new
{
    id = name, name, idx = rank, played = 1, wins = 0, draws = 0, losses = 0,
    scoresStr = "0-0", goalConDiff = 0, pts = 0, qualColor = color,
};
static object Part(string name, string key, string title, string color, params string[] teams) => new
{
    leagueName = name,
    legend = new[] { new { title, tKey = key, color, indices = new[] { 0 } } },
    table = new { all = teams.Select((team, index) => FmRow(team, index + 1, index == 0 ? color : null)).ToArray() },
};
static async Task<SportsStandings?> Standings(bool espnFails = false, bool otherSeason = false, int? failedLeague = null)
{
    string[][] teams = [["France", "Germany"], ["Sweden", "Austria"], ["Finland", "Estonia"], ["Malta", "Andorra"]];
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        if (uri.Host == "www.fotmob.com")
        {
            if (uri.AbsolutePath == $"/leagues/{failedLeague}") return null;
            var id = int.Parse(uri.Query.Split("id=")[1].Split('&')[0]);
            if (id == failedLeague) return null;
            var league = id - 9806;
            if (league is < 0 or > 3) throw new Exception($"Unexpected source id {id}");
            var season = otherSeason && league == 1 ? "2024/2025" : "2026/2027";
            var key = league == 0 ? "championship_playoff" : "promotion";
            var part = new
            {
                leagueName = "Grp. 1",
                legend = new[]
                {
                    new { title = key, tKey = key, color = "#2AD572", indices = league == 3 ? new[] { 0, 1 } : new[] { 0 } },
                    new { title = "Promotion qualification", tKey = "promotionqual", color = "#FFD908", indices = league is 1 or 2 ? new[] { 1 } : Array.Empty<int>() },
                },
                table = new { all = teams[league].Select((name, index) => FmRow(name, index + 1, null)).ToArray() },
            };
            return JsonSerializer.Serialize(new { details = new { name = $"UEFA Nations League {(char)('A' + league)}", selectedSeason = season }, table = new[] { new { data = new { tables = new[] { part } } } } });
        }
        if (uri.AbsolutePath.EndsWith("/standings"))
        {
            if (espnFails) return null;
            return JsonSerializer.Serialize(new { season = new { displayName = "2026-27" }, children = teams.Select((group, index) => new
            {
                name = $"Group {(char)('A' + index)}1",
                standings = new { entries = group.Select((name, rank) => new
                {
                    team = new { displayName = name },
                    stats = new[] { new { name = "rank", value = rank + 1, displayValue = (rank + 1).ToString() } },
                }).ToArray() },
            }).ToArray() });
        }
        if (uri.AbsolutePath.EndsWith("/scoreboard")) return "{\"events\":[]}";
        throw new Exception($"Unexpected request {uri}");
    }));
    var service = new SportsService(http, cache, new FotMobService(http, cache));
    return await service.GetStandingsAsync("soccer/uefa.nations", null, CancellationToken.None);
}

static async Task<SportsStandings?> SourceStandings(string competition, string espnSeason, string sourceSeason, object[] parts, string? requestedSeason = null)
{
    var source = FotMobService.ParseLeague(JsonSerializer.Serialize(new { details = new { selectedSeason = sourceSeason }, table = new[] { new { data = new { tables = parts } } } }));
    var names = source.Table!.Groups[0].Rows.Select(row => row.Name).ToArray();
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri =>
    {
        if (uri.Host == "www.fotmob.com") return JsonSerializer.Serialize(new { details = new { selectedSeason = sourceSeason }, table = new[] { new { data = new { tables = parts } } } });
        if (uri.AbsolutePath.EndsWith("/standings")) return JsonSerializer.Serialize(new { season = new { displayName = espnSeason }, children = new[] { new { name = "Group K", standings = new { entries = names.Select((name, index) => new {
            team = new { displayName = name }, stats = new[] {
                new { name = "rank", value = index + 1, displayValue = (index + 1).ToString() },
                new { name = "gamesPlayed", value = 1, displayValue = "1" },
                new { name = "wins", value = 0, displayValue = "0" },
                new { name = "ties", value = 0, displayValue = "0" },
                new { name = "losses", value = 0, displayValue = "0" },
                new { name = "pointsFor", value = 0, displayValue = "0" },
                new { name = "pointsAgainst", value = 0, displayValue = "0" },
                new { name = "pointDifferential", value = 0, displayValue = "0" },
                new { name = "points", value = 0, displayValue = "0" },
            },
        }).ToArray() } } } });
        if (uri.AbsolutePath.EndsWith("/scoreboard")) return "{\"events\":[]}";
        throw new Exception($"Unexpected request {uri}");
    }));
    return await new SportsService(http, cache, new FotMobService(http, cache)).GetStandingsAsync(competition, null, CancellationToken.None, requestedSeason);
}

static async Task<SportsBroadcasts> Broadcasts(Func<Uri, string?> fotMob)
{
    using var cache = new MemoryCache(new MemoryCacheOptions());
    using var http = new HttpClient(new FixtureHandler(uri => uri.Host == "www.fotmob.com" ? fotMob(uri) : """
        {"header":{"competitions":[{"id":"42","date":"2026-12-20T14:30Z","broadcasts":[{"media":{"shortName":"Fandango"}}],"competitors":[
            {"homeAway":"home","team":{"displayName":"SC Freiburg"},"score":"0"},
            {"homeAway":"away","team":{"displayName":"VfB Stuttgart"},"score":"0"}]}]}}
        """, HttpStatusCode.Forbidden));
    return (await new SportsService(http, cache, new FotMobService(http, cache)).GetBroadcastsAsync("soccer/ger.1", "42", CancellationToken.None))!;
}

sealed class FixtureHandler(Func<Uri, string?> response, HttpStatusCode failure = HttpStatusCode.ServiceUnavailable) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var json = response(request.RequestUri!);
        return Task.FromResult(new HttpResponseMessage(json is null ? failure : HttpStatusCode.OK)
        {
            Content = new StringContent(json ?? "unavailable"),
        });
    }
}
