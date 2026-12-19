namespace Standalone.Api.Services;

/// <summary>
/// Who shows a football match live in Germany according to the TV rights: by competition, weekday and kick-off in German time.
/// It fills in when no listing of the single match is available. <c>Channels</c> are certain for the match, <c>Selected</c> only
/// show some of the matches of that slot. Competitions without a confirmed rights holder are left out on purpose.
/// Checked on 2026-12-19 (DFL, Sky, DAZN, Stiftung Warentest, Sportcal, Netzwelt); update it before a term in <see cref="Rights"/> ends.
/// </summary>
public static class SportsTvRights
{
    public const string Source = "TV-Rechte";

    private sealed record Match(DateTime Start, bool GermanTeam)
    {
        public DayOfWeek Day => Start.DayOfWeek;
        public bool At(int hour, int minute) => Start.TimeOfDay == new TimeSpan(hour, minute, 0);
    }

    private sealed record Right(DateOnly Until, Func<Match, SportsBroadcast?> Show);

    private static readonly TimeZoneInfo Berlin = TimeZoneInfo.FindSystemTimeZoneById("Europe/Berlin");
    private static readonly DateOnly From = new(2026, 7, 1);
    private static readonly DateOnly Season = new(2027, 6, 30);

    /// <summary>The Friday matches of 2026/27 that Sat.1 shows as well: the opening match, matchdays 14 and 15.</summary>
    private static readonly DateOnly[] Sat1Fridays = [new(2026, 8, 28), new(2026, 12, 18), new(2027, 1, 8)];

    private static readonly Dictionary<string, Right> Rights = new(StringComparer.Ordinal)
    {
        ["soccer/ger.1"] = new(new(2029, 6, 30), Bundesliga),
        // RTL and Nitro take turns with the match on Saturday evening
        ["soccer/ger.2"] = new(new(2029, 6, 30), match => match.Day == DayOfWeek.Saturday && match.At(20, 30)
            ? Shown(["Sky", "WOW", "RTL+"], ["RTL", "Nitro"])
            : Shown(["Sky", "WOW"])),
        ["soccer/ger.dfb_pokal"] = new(Season, _ => Shown(["Sky", "WOW", "RTL+"], ["ARD", "ZDF", "RTL"])),
        ["soccer/ger.super_cup"] = new(Season, _ => Shown(["Sky", "WOW", "Sat.1"])),

        // Prime Video has one match of each Tuesday to itself, DAZN all others; the final (a Saturday) is on ZDF, too
        ["soccer/uefa.champions"] = new(Season, match => match.Day switch
        {
            DayOfWeek.Tuesday => Shown([], ["DAZN", "Prime Video"]),
            DayOfWeek.Saturday => Shown(["DAZN", "ZDF"]),
            _ => Shown(["DAZN"]),
        }),
        ["soccer/uefa.europa"] = new(Season, _ => Shown(["RTL+"], ["Sky", "RTL", "Nitro"])),
        ["soccer/uefa.europa.conf"] = new(Season, _ => Shown(["RTL+"], ["Sky", "RTL", "Nitro"])),

        ["soccer/eng.1"] = new(new(2031, 6, 30), _ => Shown(["Sky", "WOW"])),
        ["soccer/eng.2"] = new(new(2028, 6, 30), _ => Shown(["Sky", "WOW"])),
        ["soccer/eng.league_cup"] = new(new(2028, 6, 30), _ => Shown(["Sky", "WOW"])),
        ["soccer/eng.fa"] = new(Season, _ => Shown(["DAZN"])),
        ["soccer/esp.1"] = new(Season, _ => Shown(["DAZN"])),
        ["soccer/esp.copa_del_rey"] = new(new(2029, 6, 30), _ => Shown(["DAZN"])),
        ["soccer/ita.1"] = new(Season, _ => Shown(["DAZN"])),
        ["soccer/ita.coppa_italia"] = new(Season, _ => Shown(["DAZN"])),
        ["soccer/fra.1"] = new(Season, _ => Shown(["DAZN"])),
        ["soccer/fra.coupe_de_france"] = new(new(2030, 6, 30), _ => Shown([], ["DAZN", "Sportdigital"])),
        ["soccer/ned.1"] = new(new(2028, 6, 30), _ => Shown(["Sportdigital"])),
        ["soccer/por.1"] = new(new(2028, 6, 30), _ => Shown(["Sportdigital"])),
        ["soccer/sco.1"] = new(Season, _ => Shown([], ["Sportdigital"])),
        ["soccer/ksa.1"] = new(Season, _ => Shown([], ["Sportdigital"])),
        ["soccer/tur.1"] = new(Season, _ => Shown(["beIN Sports (Digiturk)"])),
        ["soccer/usa.1"] = new(Season, _ => Shown(["Apple TV"])),

        // ARD, ZDF and RTL share the matches of the German national team
        ["soccer/uefa.nations"] = new(Season, match => match.GermanTeam ? GermanTeam() : Shown(["DAZN"])),
        ["soccer/uefa.euroq"] = new(Season, match => match.GermanTeam ? GermanTeam() : null),
        ["soccer/fifa.friendly"] = new(Season, match => match.GermanTeam ? GermanTeam() : null),
    };

    /// <summary>The German broadcasters of the match, or null when the rights are not known for it.</summary>
    public static SportsBroadcast? ForGermany(string competition, DateTimeOffset start, string home, string away)
    {
        if (!Rights.TryGetValue(competition, out var right)) return null;
        var local = TimeZoneInfo.ConvertTime(start, Berlin).DateTime;
        var day = DateOnly.FromDateTime(local);
        return day < From || day > right.Until ? null : right.Show(new Match(local, home == "Germany" || away == "Germany"));
    }

    private static SportsBroadcast Bundesliga(Match match) => match.Day switch
    {
        DayOfWeek.Sunday => Shown(["DAZN"]),
        DayOfWeek.Friday when Sat1Fridays.Contains(DateOnly.FromDateTime(match.Start)) => Shown(["Sky", "WOW", "Sat.1", "Joyn"]),
        DayOfWeek.Saturday when match.At(15, 30) => Shown(["Sky", "WOW", "DAZN (Konferenz)"], ["RTL"]),
        DayOfWeek.Tuesday or DayOfWeek.Wednesday or DayOfWeek.Thursday => Shown(["Sky", "WOW", "DAZN (Konferenz)"]),
        _ => Shown(["Sky", "WOW"], ["RTL"]),
    };

    private static SportsBroadcast GermanTeam() => Shown([], ["ARD", "ZDF", "RTL"]);

    private static SportsBroadcast Shown(string[] channels, string[]? selected = null) => new("DE", channels, selected);
}
