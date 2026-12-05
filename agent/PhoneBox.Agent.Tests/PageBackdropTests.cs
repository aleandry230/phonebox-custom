using System.Text.Json;
using Microsoft.AspNetCore.Http;
using PhoneBox.Agent;
using Xunit;

namespace PhoneBox.Agent.Tests;

public sealed class PageBackdropTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("phonebox-backdrop-").FullName;
    public void Dispose() { try { Directory.Delete(_dir, true); } catch { } }

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D];
    private static readonly byte[] Webp = [(byte)'R', (byte)'I', (byte)'F', (byte)'F', 0, 0, 0, 0, (byte)'W', (byte)'E', (byte)'B', (byte)'P'];

    private AgentConfig Load(string pagesJson)
    {
        var path = Path.Combine(_dir, "config.json");
        File.WriteAllText(path, $$"""{"pages":{{pagesJson}}}""");
        return new ConfigStore(path).Get();
    }

    [Fact]
    public void ABackdropIsNormalizedOnLoad()
    {
        var pages = Load("""
          [{"title":"A","backdrop":{"mode":"Gradient","colors":["#ABCDEF","red","url(x)"],"speed":5,"dim":200}},
          {"title":"B","backdrop":{"mode":"image","speed":9999,"dim":-4}},
          {"title":"C","backdrop":{"mode":"sparkles"}},
          {"title":"D"}]
          """).Pages;
        var a = pages[0].Backdrop!;
        Assert.Equal("gradient", a.Mode);
        Assert.Equal(["#abcdef", "#14a0b4", "#be3ca0"], a.Colors); // only #rrggbb stays; the rest fall back to the default in place
        Assert.Equal(10, a.Speed);
        Assert.Equal(90, a.Dim);
        var b = pages[1].Backdrop!;
        Assert.Equal("image", b.Mode);
        Assert.Equal(300, b.Speed);
        Assert.Equal(0, b.Dim);
        Assert.Equal(BackdropConfig.DefaultColors, b.Colors);
        Assert.Null(pages[2].Backdrop); // unknown mode = none
        Assert.Null(pages[3].Backdrop);
    }

    [Fact]
    public void AnAnimatedBackdropKeepsAKnownStyleOnly()
    {
        var cfg = Load("""
          [{"title":"A","backdrop":{"mode":"Animated","style":" Liquid "}},
          {"title":"B","backdrop":{"mode":"animated","style":"<script>"}},
          {"title":"C","backdrop":{"mode":"animated"}},
          {"title":"D","backdrop":{"mode":"gradient","style":"silk"}}]
          """);
        var pages = cfg.Pages;
        Assert.Equal(("animated", "liquid"), (pages[0].Backdrop!.Mode, pages[0].Backdrop!.Style));
        Assert.Equal("silk", pages[1].Backdrop!.Style); // unknown = the default scene
        Assert.Equal("silk", pages[2].Backdrop!.Style);
        Assert.Null(pages[3].Backdrop!.Style); // only the animated mode has one
        Assert.Equal(BackdropConfig.DefaultColors, pages[2].Backdrop!.Colors);

        var json = JsonSerializer.Serialize(cfg.ToPublic(), ConfigStore.WriteOpts);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("liquid", doc.RootElement.GetProperty("pages")[0].GetProperty("backdrop").GetProperty("style").GetString());
    }

    [Fact]
    public void ThePhoneGetsTheLookAndThePictureRevisionAsText()
    {
        var cfg = Load("""[{"id":"home","title":"Home","backdrop":{"mode":"image"}},{"id":"b","title":"B","backdrop":{"mode":"gradient"}}]""");
        var json = JsonSerializer.Serialize(cfg.ToPublic(backdropRev: id => id == "home" ? 9019088123725100162 : 7), ConfigStore.WriteOpts);
        using var doc = JsonDocument.Parse(json);
        var pages = doc.RootElement.GetProperty("pages");
        Assert.Equal("9019088123725100162", pages[0].GetProperty("backdrop").GetProperty("rev").GetString());
        Assert.Equal("image", pages[0].GetProperty("backdrop").GetProperty("mode").GetString());
        Assert.False(pages[1].GetProperty("backdrop").TryGetProperty("rev", out _)); // only an image has one
        Assert.Equal(3, pages[1].GetProperty("backdrop").GetProperty("colors").GetArrayLength());
    }

    [Fact]
    public void PicturesAreKeptPerPageWithTheirOwnRevision()
    {
        var store = new PageBackdropStore(_dir);
        Assert.Null(store.Revision("home"));
        Assert.Null(store.For("home").Save(Png));
        Assert.Null(store.For("two").Save(Webp));
        Assert.Equal("image/png", store.For("home").Read()!.Value.ContentType);
        Assert.Equal("image/webp", store.For("two").Read()!.Value.ContentType);
        Assert.NotEqual(store.Revision("home"), store.Revision("two"));
        Assert.Equal(store.Revision("home"), new PageBackdropStore(_dir).Revision("home")); // the same after a restart
        Assert.Contains("Only JPEG, PNG or WEBP", store.For("home").Save([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));

        store.For("home").Remove();
        Assert.Null(store.Revision("home"));
        Assert.NotNull(store.Revision("two"));
    }

    [Fact]
    public void ThePageIdCannotLeaveTheFolder()
    {
        var store = new PageBackdropStore(_dir);
        Assert.Null(store.For("../../evil").Save(Png));
        Assert.False(File.Exists(Path.Combine(_dir, "..", "..", "evil.png")));
        Assert.Equal("______evil.png", Path.GetFileName(Directory.GetFiles(_dir, "*.png").Single()));
    }

    [Fact]
    public void PicturesOfDeletedPagesAreCleanedUp()
    {
        var store = new PageBackdropStore(_dir);
        store.For("keep").Save(Png);
        store.For("gone").Save(Png);
        store.Cleanup(["keep"]);
        Assert.NotNull(store.Revision("keep"));
        Assert.Null(store.Revision("gone"));
        Assert.False(File.Exists(Path.Combine(_dir, "gone.png")));
    }

    [Fact]
    public void ThePictureIsServedToThePhoneButUploadingStaysOnThisComputer()
    {
        Assert.True(Lan.AllowedOverLan(new PathString("/api/pagebg")));
        Assert.False(Lan.AllowedOverLan(new PathString("/api/settings/pagebg")));
    }
}
