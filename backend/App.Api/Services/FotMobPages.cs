using System.Text.Json;
using System.Text.RegularExpressions;

namespace Standalone.Api.Services;

public sealed partial class FotMobService
{
    private Task<string?> PlayerJsonAsync(string id, CancellationToken token) =>
        GetCachedAsync($"fotmob:player:{id}", $"{Api}/playerData?id={id}", PlayerCache, token, ("players", id));

    private Task<string?> TeamJsonAsync(string id, CancellationToken token) =>
        GetCachedAsync($"fotmob:team:{id}", $"{Api}/teams?id={id}&ccode3=DEU", TeamCache, token, ("teams", id));

    private Task<string?> MatchJsonAsync(string id, bool live, CancellationToken token) =>
        GetCachedAsync($"fotmob:match:{id}", $"{Api}/matchDetails?matchId={id}", live ? LiveCache : MatchCache, token, ("match", id));

    // The public pages include the same records as the JSON feeds. Read only the
    // requested record and verify its id before putting it in the shared cache.
    private async Task<string?> ReadPageAsync(string section, string id, CancellationToken token)
    {
        if (!IsValidPlayerId(id)) return null;
        var html = await http.GetStringAsync($"https://www.fotmob.com/{section}/{id}", token);
        var script = PageDataScript().Match(html);
        if (!script.Success) return null;
        var start = script.Index + script.Length;
        var end = html.IndexOf("</script>", start, StringComparison.OrdinalIgnoreCase);
        if (end < 0) return null;
        using var document = JsonDocument.Parse(html.AsMemory(start, end - start));
        if (!TryChild(document.RootElement, "props", out var props) || !TryChild(props, "pageProps", out var page)) return null;
        TryChild(page, "fallback", out var fallback);
        switch (section)
        {
            case "players":
                if (!TryChild(page, "data", out var player) && !TryChild(fallback, $"player:{id}", out player)) return null;
                return Text(player, "id") == id && !string.IsNullOrWhiteSpace(Text(player, "name")) ? player.GetRawText() : null;
            case "teams":
                if (!TryChild(fallback, $"team-{id}", out var team)) return null;
                return TryChild(team, "details", out var details) && Text(details, "id") == id ? team.GetRawText() : null;
            case "match":
                return TryChild(page, "general", out var general) && Text(general, "matchId") == id ? page.GetRawText() : null;
            case "leagues":
                return TryChild(page, "details", out var league) && Text(league, "id") == id ? page.GetRawText() : null;
            default:
                return null;
        }
    }

    [GeneratedRegex("""<script\b[^>]*\sid=["']__NEXT_DATA__["'][^>]*>""", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex PageDataScript();
}
