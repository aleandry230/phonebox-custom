using System.Text.Json;
using PhoneBox.Agent;
using Xunit;

/// <summary>The phone's layout write (LayoutEdit): only page order, shown pages and widgets, and only checked values.</summary>
public class LayoutEditTests
{
    private const string Config = """
        {"shortcuts":[{"id":"term","label":"Terminal","cmd":"wt.exe"}],
         "rules":[{"id":"r1","name":"Rule"}],
         "pages":[
          {"id":"home","title":"Home","backdrop":{"mode":"gradient","colors":["#112233","#445566","#778899"],"speed":40},"widgets":[
            {"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4,"appearance":{"style":"glass"},"options":{"weather":false,"custom":"kept"}},
            {"id":"media","type":"media","x":6,"y":0,"w":6,"h":4}]},
          {"id":"ai","title":"AI","widgets":[
            {"id":"quotas","type":"quotas","x":0,"y":0,"w":12,"h":6},
            {"id":"sessions","type":"sessions","x":0,"y":6,"w":12,"h":2}]},
          {"id":"tools","title":"Tools","enabled":false,"widgets":[
            {"id":"cmd","type":"command","x":0,"y":0,"w":6,"h":3,"options":{"title":"Time","command":"Get-Date"}},
            {"id":"procs","type":"processes","x":6,"y":0,"w":6,"h":4,"options":{"allowKill":false}}]}]}
        """;

    private static (ConfigStore Store, string Path) Make()
    {
        var path = Path.Combine(Path.GetTempPath(), $"phonebox-layout-{Guid.NewGuid():N}.json");
        File.WriteAllText(path, Config);
        return (new ConfigStore(path), path);
    }

    private static void Cleanup(string path) { File.Delete(path); File.Delete(path + ".bak"); }

    private static LayoutEdit.Result Apply(ConfigStore cfg, object layout) =>
        LayoutEdit.Apply(cfg, layout as string ?? JsonSerializer.Serialize(layout), cfg.Version);

    private static WidgetConfig W(ConfigStore cfg, string page, string id) => cfg.Get().Pages.First(p => p.Id == page).Widgets!.First(w => w.Id == id);

    private static object Geo(string id, string type, int x, int y, int w, int h, object? options = null) =>
        options is null ? new { id, type, x, y, w, h } : new { id, type, x, y, w, h, options };

    [Fact]
    public void AcceptsAReorderAndAMoveAndKeepsEverythingElse()
    {
        var (cfg, path) = Make();
        try
        {
            var before = JsonSerializer.Serialize(cfg.Get().Shortcuts) + JsonSerializer.Serialize(cfg.Get().Rules);
            var r = Apply(cfg, new
            {
                pages = new object[]
                {
                    new { id = "ai", widgets = new[] { Geo("sessions", "sessions", 0, 0, 12, 2), Geo("quotas", "quotas", 0, 2, 12, 6) } },
                    new { id = "home", enabled = true },
                    new { id = "tools", enabled = true },
                },
            });
            Assert.Equal(200, r.Status);
            Assert.Equal(cfg.VersionText, r.Version);
            Assert.Equal(["ai", "home", "tools"], cfg.Get().Pages.Select(p => p.Id));
            Assert.True(cfg.Get().Pages.First(p => p.Id == "tools").Enabled);
            Assert.Equal((0, 2), (W(cfg, "ai", "quotas").X, W(cfg, "ai", "quotas").Y));
            Assert.Equal(0, W(cfg, "ai", "sessions").Y);
            // the page sent without widgets keeps them, with their appearance, options and backdrop
            Assert.Equal("glass", W(cfg, "home", "clock").Appearance?.Style);
            Assert.Equal("kept", W(cfg, "home", "clock").Str("custom"));
            Assert.Equal("gradient", cfg.Get().Pages.First(p => p.Id == "home").Backdrop?.Mode);
            Assert.Equal("Get-Date", W(cfg, "tools", "cmd").Str("command"));
            Assert.Equal(before, JsonSerializer.Serialize(cfg.Get().Shortcuts) + JsonSerializer.Serialize(cfg.Get().Rules));
        }
        finally { Cleanup(path); }
    }

    [Fact]
    public void AReorderOfSomePagesKeepsTheOthersInTheirSlots()
    {
        var (cfg, path) = Make();
        try
        {
            Assert.Equal(200, Apply(cfg, new { pages = new object[] { new { id = "tools" }, new { id = "home" } } }).Status);
            Assert.Equal(["tools", "ai", "home"], cfg.Get().Pages.Select(p => p.Id));
        }
        finally { Cleanup(path); }
    }

    [Theory]
    [InlineData("""{"pages":[],"shortcuts":[]}""")]                                  // another section
    [InlineData("""{"rules":[]}""")]
    [InlineData("""{"pages":[{"id":"home","title":"Hacked"}]}""")]                 // a page field other than order / shown / widgets
    [InlineData("""{"pages":[{"id":"nope"}]}""")]                                  // a page that does not exist
    [InlineData("""{"pages":[{"id":"home"},{"id":"home"}]}""")]
    [InlineData("""{"pages":[{"id":"home","enabled":"yes"}]}""")]
    [InlineData("""{"pages":[{"id":"home","enabled":false},{"id":"ai","enabled":false}]}""")] // every page hidden
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"x","type":"no-such-widget","x":0,"y":0,"w":2,"h":2}]}]}""")]
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"media","x":0,"y":0,"w":6,"h":4}]}]}""")] // changed type
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4,"appearance":{}}]}]}""")]
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"../x","type":"clock","x":0,"y":0,"w":6,"h":4}]}]}""")] // bad id
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4},{"id":"media","type":"media","x":4,"y":0,"w":6,"h":4}]}]}""")] // overlap
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":8,"y":0,"w":6,"h":4}]}]}""")]  // off the grid
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":16,"w":6,"h":4}]}]}""")]
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4,"options":{"weather":"yes"}}]}]}""")] // bad option type
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4,"options":{"align":"diagonal"}}]}]}""")]
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"b","type":"button","x":0,"y":4,"w":2,"h":2,"options":{"id":"made-up"}}]}]}""")] // a shortcut that does not exist
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"c2","type":"command","x":0,"y":4,"w":4,"h":2}]}]}""")] // a command widget
    [InlineData("""{"pages":[{"id":"home","widgets":[{"id":"h2","type":"html","x":0,"y":4,"w":4,"h":2}]}]}""")]
    [InlineData("not json")]
    public void RefusesAnythingElse(string layout)
    {
        var (cfg, path) = Make();
        try
        {
            var before = File.ReadAllText(path);
            var r = LayoutEdit.Apply(cfg, layout, cfg.Version);
            Assert.Equal(400, r.Status);
            Assert.Equal(before, File.ReadAllText(path));
        }
        finally { Cleanup(path); }
    }

    [Fact]
    public void RefusesAnOversizedLayoutAndOneWithoutAVersion()
    {
        var (cfg, path) = Make();
        try
        {
            var big = """{"pages":[{"id":"home","widgets":[{"id":"clock","type":"clock","x":0,"y":0,"w":6,"h":4,"options":{"label":" """ + new string('x', LayoutEdit.MaxLength) + "\"}}]}]}";
            Assert.Equal(413, LayoutEdit.Apply(cfg, big, cfg.Version).Status);
            Assert.Equal(400, LayoutEdit.Apply(cfg, """{"pages":[]}""", null).Status);
            Assert.Equal(409, LayoutEdit.Apply(cfg, """{"pages":[{"id":"ai"}]}""", cfg.Version - 1).Status);
        }
        finally { Cleanup(path); }
    }

    [Fact]
    public void AddsAndRemovesWidgetsWithCheckedOptions()
    {
        var (cfg, path) = Make();
        try
        {
            var r = Apply(cfg, new
            {
                pages = new object[]
                {
                    new { id = "home", widgets = new[]
                    {
                        Geo("clock", "clock", 0, 0, 6, 4, new { weather = true, align = "center", custom = "phone", status = (object?)null }),
                        Geo("timer", "timer", 0, 4, 3, 3, new { label = "Tea", presets = new[] { " 3 ", "", "5" }, color = "#ff0000" }),
                        Geo("b", "button", 3, 4, 2, 2, new { id = "term" }),
                        Geo("guba", "guba", 5, 4, 3, 3, new { count = 99 }),
                    } },
                },
            });
            Assert.Equal(200, r.Status);
            var ids = cfg.Get().Pages.First(p => p.Id == "home").Widgets!.Select(w => w.Id);
            Assert.Equal(["clock", "timer", "b", "guba"], ids); // media removed
            var clock = W(cfg, "home", "clock");
            Assert.True(clock.Bool("weather"));
            Assert.Equal("center", clock.Str("align"));
            Assert.Equal("kept", clock.Str("custom")); // not an option of the catalog: the phone cannot set it
            Assert.Equal("Tea", W(cfg, "home", "timer").Str("label"));
            Assert.Equal(["3", "5"], W(cfg, "home", "timer").Opt("presets")!.Value.EnumerateArray().Select(e => e.GetString()));
            Assert.Equal("term", W(cfg, "home", "b").Str("id"));
            Assert.Equal(15, W(cfg, "home", "guba").Int("count")); // clamped to the catalog's maximum
        }
        finally { Cleanup(path); }
    }

    [Fact]
    public void PermissionSwitchesAndCommandsStayAsTheComputerSetThem()
    {
        var (cfg, path) = Make();
        try
        {
            var r = Apply(cfg, new
            {
                pages = new object[]
                {
                    new { id = "tools", enabled = true, widgets = new[]
                    {
                        Geo("cmd", "command", 0, 0, 6, 3, new { title = "Clock", command = "format c:", interval = 5 }),
                        Geo("procs", "processes", 6, 0, 6, 4, new { allowKill = true }),
                        Geo("procs-2", "processes", 0, 4, 6, 4), // added: ending processes stays off (its default is on)
                        Geo("dock", "docker", 6, 4, 6, 4, new { control = true }),
                    } },
                },
            });
            Assert.Equal(200, r.Status);
            Assert.Equal("Clock", W(cfg, "tools", "cmd").Str("title"));
            Assert.Equal("Get-Date", W(cfg, "tools", "cmd").Str("command"));
            Assert.Null(W(cfg, "tools", "cmd").Int("interval"));
            Assert.False(W(cfg, "tools", "procs").Bool("allowKill"));
            Assert.False(W(cfg, "tools", "procs-2").Bool("allowKill"));
            Assert.False(W(cfg, "tools", "dock").Bool("control"));
            Assert.False(cfg.Get().AllowKill());
            Assert.False(LayoutEdit.PhoneMaySet("html", "url"));
            Assert.False(LayoutEdit.PhoneMaySet("command", "command"));
            Assert.False(LayoutEdit.PhoneMaySet("camera", "camera"));
            Assert.True(LayoutEdit.PhoneMaySet("clock", "weather"));
        }
        finally { Cleanup(path); }
    }

    [Theory]
    [InlineData("/api/layout", true)]
    [InlineData("/api/catalog", true)]
    [InlineData("/api/settings", false)]
    [InlineData("/api/layout/x", false)]
    public void OnlyTheLayoutWriteIsOpenOverWifi(string path, bool allowed) =>
        Assert.Equal(allowed, Lan.AllowedOverLan(new Microsoft.AspNetCore.Http.PathString(path)));
}
