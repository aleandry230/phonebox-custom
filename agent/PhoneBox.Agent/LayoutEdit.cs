using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PhoneBox.Agent;

/// <summary>
/// The phone's layout write (the panel's edit mode): the order of the pages it names, whether each one shows, and the
/// widgets of each page it sends — their places and sizes, the ones added and removed, and the options the phone may
/// set. Nothing else of the settings is reachable: shortcuts, rules, commands, keys and the rest are kept as saved.
/// </summary>
/// <remarks>
/// Payload: <c>{"pages":[{"id":"home","enabled":true,"widgets":[{"id","type","x","y","w","h","options"}]}, …]}</c>.
/// A page without "widgets" keeps its widgets. A widget the page already has (same id and type) keeps everything the
/// phone does not send (appearance, upright place, options the phone cannot set); one the page does not have is new.
/// </remarks>
public static partial class LayoutEdit
{
    /// <summary>Longest payload (it travels in the query string: the Android proxy forwards no request body).</summary>
    public const int MaxLength = 12_000;
    public const int MaxWidgets = 64;
    private const int MaxText = 500, MaxTextarea = 4000, MaxList = 100;

    public sealed record Result(int Status, string? Error = null, string? Version = null);

    // Options the agent reads as a permission (an action on the computer, data sent out or shown) or that hold a
    // command, an address or a path: the phone never sets them, an existing widget keeps its saved value, and a widget
    // the phone adds gets the switches off (some default to on).
    private static readonly HashSet<string> LockedKeys = new(StringComparer.Ordinal)
    {
        "control", "allowKill", "allowLaunch", "allowLaunchOthers", "record", "paste", "open", "enter", "lookup",
        "storeCovers", "workBuddyApprovals",
    };
    private static readonly HashSet<(string Type, string Key)> LockedTypeKeys =
    [
        ("command", "command"), ("command", "commandUnix"), ("command", "interval"), ("html", "html"), ("html", "url"), ("image", "url"),
        ("hadash", "address"), ("mqtt", "actions"), ("github", "notifications"), ("discord-pings", "text"), ("slack", "text"),
    ];
    // Widgets the phone cannot add: their content is a script, a page or other widgets, set on the computer.
    private static readonly HashSet<string> NotAddable = new(StringComparer.Ordinal) { "command", "html", "stack" };
    // The option types the phone has an editor for; the pickers that need the computer (cameras, devices…) stay there.
    private static readonly HashSet<string> PhoneTypes = new(StringComparer.Ordinal)
    {
        "bool", "number", "select", "multi", "color", "text", "textarea", "lines", "shortcut", "shortcuts",
    };

    private static readonly Lazy<Dictionary<string, Dictionary<string, JsonElement>>> Schemas = new(() =>
    {
        using var doc = JsonDocument.Parse(Catalog.WidgetsJson);
        return doc.RootElement.EnumerateArray().ToDictionary(
            w => w.GetProperty("type").GetString()!,
            w => w.TryGetProperty("options", out var opts) && opts.ValueKind == JsonValueKind.Array
                ? opts.EnumerateArray().Where(o => o.TryGetProperty("key", out _)).ToDictionary(o => o.GetProperty("key").GetString()!, o => o.Clone())
                : new Dictionary<string, JsonElement>(), StringComparer.Ordinal);
    });

    [GeneratedRegex("^[a-z0-9][a-z0-9-]{0,47}$")]
    private static partial Regex IdRule();

    /// <summary>Whether the phone may set this option of this widget type (false for unknown keys too).</summary>
    public static bool PhoneMaySet(string type, string key) =>
        Schemas.Value.TryGetValue(type, out var opts) && opts.TryGetValue(key, out var o) && !Locked(type, key, o);

    private static bool Locked(string type, string key, JsonElement schema) =>
        LockedKeys.Contains(key) || LockedTypeKeys.Contains((type, key)) || !PhoneTypes.Contains(TypeOf(schema));

    private static string TypeOf(JsonElement schema) => schema.TryGetProperty("type", out var t) && t.ValueKind == JsonValueKind.String ? t.GetString()! : "";

    public static Result Apply(ConfigStore cfg, string? layout, long? expectedVersion)
    {
        if (string.IsNullOrEmpty(layout)) return new(400, "layout expected");
        if (layout.Length > MaxLength) return new(413, "layout too large");
        if (expectedVersion is null) return new(400, "version is missing");

        // Work on a copy: cfg.Get() is the shared, cached config, and a save may still refuse.
        var copy = JsonSerializer.Deserialize<AgentConfig>(JsonSerializer.Serialize(cfg.Get(), ConfigStore.WriteOpts), ConfigStore.WriteOpts)!;
        string? err;
        try
        {
            using var doc = JsonDocument.Parse(layout, new JsonDocumentOptions { MaxDepth = 8 });
            err = Change(copy, doc.RootElement);
        }
        catch (JsonException) { return new(400, "invalid JSON"); }
        if (err is not null) return new(400, err);

        var saveErr = cfg.Save(JsonSerializer.Serialize(copy, ConfigStore.WriteOpts), expectedVersion, out var savedVersion);
        if (saveErr == ConfigStore.Conflict) return new(409, saveErr);
        return saveErr is null ? new(200, null, savedVersion.ToString(CultureInfo.InvariantCulture)) : new(400, saveErr);
    }

    private static string? Change(AgentConfig c, JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object) return "layout must be an object";
        foreach (var p in root.EnumerateObject())
            if (p.Name != "pages") return $"unknown section '{Cut(p.Name)}'";
        if (!root.TryGetProperty("pages", out var list) || list.ValueKind != JsonValueKind.Array) return "pages expected";

        var named = new List<PageConfig>();
        foreach (var entry in list.EnumerateArray())
        {
            if (entry.ValueKind != JsonValueKind.Object) return "page must be an object";
            foreach (var p in entry.EnumerateObject())
                if (p.Name is not ("id" or "enabled" or "widgets")) return $"unknown page field '{Cut(p.Name)}'";
            var id = entry.TryGetProperty("id", out var idEl) && idEl.ValueKind == JsonValueKind.String ? idEl.GetString()! : "";
            var page = c.Pages.FirstOrDefault(p => p.Id == id);
            if (page is null) return $"unknown page '{Cut(id)}'";
            if (named.Contains(page)) return $"page '{Cut(id)}' named twice";
            named.Add(page);
            if (entry.TryGetProperty("enabled", out var en))
            {
                if (en.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) return "enabled must be true or false";
                page.Enabled = en.GetBoolean();
            }
            if (entry.TryGetProperty("widgets", out var ws) && Widgets(c, page, ws) is { } werr) return $"page '{Cut(id)}': {werr}";
        }

        // the pages named take the slots they had, in the order sent; the others (another device's pages) stay put
        var slots = named.Select(p => c.Pages.IndexOf(p)).Order().ToList();
        for (var i = 0; i < slots.Count; i++) c.Pages[slots[i]] = named[i];
        if (c.Pages.Count > 0 && c.Pages.All(p => !p.Enabled)) return "at least one page must stay shown";
        return null;
    }

    private static string? Widgets(AgentConfig c, PageConfig page, JsonElement ws)
    {
        if (ws.ValueKind != JsonValueKind.Array) return "widgets must be a list";
        if (ws.GetArrayLength() > MaxWidgets) return "too many widgets";
        var saved = (page.Widgets ?? []).ToDictionary(w => w.Id, StringComparer.Ordinal);
        var result = new List<WidgetConfig>();
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var e in ws.EnumerateArray())
        {
            if (e.ValueKind != JsonValueKind.Object) return "widget must be an object";
            foreach (var p in e.EnumerateObject())
                if (p.Name is not ("id" or "type" or "x" or "y" or "w" or "h" or "options")) return $"unknown widget field '{Cut(p.Name)}'";
            var id = Str(e, "id");
            var type = Str(e, "type");
            if (id is null || !IdRule().IsMatch(id)) return "bad widget id";
            if (!ids.Add(id)) return $"widget '{id}' listed twice";
            if (type is null || !Catalog.IsWidget(type)) return $"unknown widget type '{Cut(type ?? "")}'";
            if (Int(e, "x") is not { } x || Int(e, "y") is not { } y || Int(e, "w") is not { } w || Int(e, "h") is not { } h) return $"widget '{id}': place expected";
            var (minW, minH) = Catalog.MinSize(type);
            if (x < 0 || y < 0 || w < Math.Min(minW, Catalog.Cols) || h < Math.Min(minH, Catalog.MaxRows) || x + w > Catalog.Cols || y + h > Catalog.MaxRows)
                return $"widget '{id}' is off the grid or too small";

            WidgetConfig widget;
            var isNew = !saved.TryGetValue(id, out var old);
            if (!isNew)
            {
                if (old!.Type != type) return $"widget '{id}' changed type";
                widget = old.Clone();
            }
            else
            {
                if (NotAddable.Contains(type)) return $"a {type} widget is added on the computer";
                widget = new WidgetConfig { Id = id, Type = type };
            }
            widget.X = x; widget.Y = y; widget.W = w; widget.H = h;
            if (e.TryGetProperty("options", out var opts) && Options(c, widget, opts) is { } oerr) return $"widget '{id}': {oerr}";
            if (isNew) LockNew(widget);
            result.Add(widget);
        }

        // widgets left off landscape take no place there
        var placed = result.Where(w => w.LandscapeHidden != true).ToList();
        for (var i = 0; i < placed.Count; i++)
            for (var j = i + 1; j < placed.Count; j++)
            {
                var (a, b) = (placed[i], placed[j]);
                if (a.X < b.X + b.W && b.X < a.X + a.W && a.Y < b.Y + b.H && b.Y < a.Y + a.H) return $"widgets '{a.Id}' and '{b.Id}' overlap";
            }
        page.Widgets = result;
        return null;
    }

    /// <summary>A widget the phone added: the permission switches off, whatever their default.</summary>
    private static void LockNew(WidgetConfig w)
    {
        if (!Schemas.Value.TryGetValue(w.Type, out var opts)) return;
        foreach (var (key, schema) in opts)
            if (TypeOf(schema) == "bool" && (LockedKeys.Contains(key) || LockedTypeKeys.Contains((w.Type, key)))) w.Set(key, false);
    }

    private static string? Options(AgentConfig c, WidgetConfig w, JsonElement opts)
    {
        if (opts.ValueKind != JsonValueKind.Object) return "options must be an object";
        var schemas = Schemas.Value.GetValueOrDefault(w.Type) ?? [];
        foreach (var p in opts.EnumerateObject())
        {
            // unknown keys are dropped; the locked ones keep what the computer saved
            if (!schemas.TryGetValue(p.Name, out var schema) || Locked(w.Type, p.Name, schema)) continue;
            if (p.Value.ValueKind == JsonValueKind.Null) { w.Options?.Remove(p.Name); continue; } // back to the default
            var stored = w.Opt(p.Name);
            if (Value(c, schema, p.Value, stored) is not { } value) return $"bad value for '{Cut(p.Name)}'";
            (w.Options ??= [])[p.Name] = value;
        }
        return null;
    }

    /// <summary>The value checked against the option's type, clamped where it has a range; null when it does not fit.</summary>
    private static JsonElement? Value(AgentConfig c, JsonElement schema, JsonElement v, JsonElement? stored)
    {
        bool Same() => stored is { } s && JsonElement.DeepEquals(s, v); // a value the computer saved is always kept
        HashSet<string> Choices() => schema.TryGetProperty("choices", out var ch) && ch.ValueKind == JsonValueKind.Array
            ? ch.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.Array && x.GetArrayLength() > 0 && x[0].ValueKind == JsonValueKind.String)
                .Select(x => x[0].GetString()!).ToHashSet(StringComparer.Ordinal)
            : [];
        string[]? Strings(int max, int maxLen) => v.ValueKind == JsonValueKind.Array && v.GetArrayLength() <= max
            && v.EnumerateArray().All(x => x.ValueKind == JsonValueKind.String && x.GetString()!.Length <= maxLen)
            ? [.. v.EnumerateArray().Select(x => x.GetString()!)] : null;
        var shortcutIds = c.Shortcuts.Select(s => s.Id).ToHashSet(StringComparer.Ordinal);

        switch (TypeOf(schema))
        {
            case "bool":
                return v.ValueKind is JsonValueKind.True or JsonValueKind.False ? v.Clone() : null;
            case "number":
                if (v.ValueKind != JsonValueKind.Number) return null;
                var n = v.GetDouble();
                if (schema.TryGetProperty("min", out var min) && min.ValueKind == JsonValueKind.Number) n = Math.Max(n, min.GetDouble());
                if (schema.TryGetProperty("max", out var max) && max.ValueKind == JsonValueKind.Number) n = Math.Min(n, max.GetDouble());
                return JsonSerializer.SerializeToElement(n);
            case "select":
                return v.ValueKind == JsonValueKind.String && (Choices().Contains(v.GetString()!) || Same()) ? v.Clone() : null;
            case "multi":
                var picked = Strings(MaxList, MaxText);
                var known = Choices();
                var savedList = stored is { ValueKind: JsonValueKind.Array } sl ? sl.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!).ToHashSet() : [];
                return picked is not null && picked.All(x => known.Contains(x) || savedList.Contains(x)) ? JsonSerializer.SerializeToElement(picked.Distinct()) : null;
            case "color":
                return v.ValueKind == JsonValueKind.String && HexColor().IsMatch(v.GetString()!) ? v.Clone() : null;
            case "text":
                return v.ValueKind == JsonValueKind.String && v.GetString()!.Length <= MaxText ? v.Clone() : null;
            case "textarea":
                return v.ValueKind == JsonValueKind.String && v.GetString()!.Length <= MaxTextarea ? v.Clone() : null;
            case "lines":
                return Strings(MaxList, MaxText) is { } lines ? JsonSerializer.SerializeToElement(lines.Select(l => l.Trim()).Where(l => l.Length > 0)) : null;
            case "shortcut":
                // a shortcut is picked from the computer's list, never made here
                return v.ValueKind == JsonValueKind.String && (v.GetString() == "" || shortcutIds.Contains(v.GetString()!)) ? v.Clone() : null;
            case "shortcuts":
                return Strings(MaxList * 2, 64) is { } sc && sc.All(shortcutIds.Contains) ? JsonSerializer.SerializeToElement(sc.Distinct()) : null;
            default:
                return null;
        }
    }

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColor();

    private static string? Str(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    private static int? Int(JsonElement e, string key) => e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n) ? n : null;
    private static string Cut(string s) => s.Length > 40 ? s[..40] : s;
}
