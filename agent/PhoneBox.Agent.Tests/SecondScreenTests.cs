using Microsoft.AspNetCore.Http;
using PhoneBox.Agent;
using Xunit;

public sealed class SecondScreenTests
{
    private static readonly SecondScreen.Monitor Right = new("Virtual Display Driver", 1920, -200, 1280, 720);

    [Theory]
    [InlineData(0, 0, 1920, -200)]
    [InlineData(0.5, 0.5, 2560, 160)]
    [InlineData(1, 1, 3199, 519)]       // the far edge is the last pixel, not the next monitor's first
    [InlineData(-0.3, 1.7, 1920, 519)]  // a touch on the letterbox bars stays on the monitor
    public void MapsAFractionOfThePictureToThatMonitorsDesktopPixel(double nx, double ny, int x, int y) =>
        Assert.Equal((x, y), SecondScreen.ToPixel(nx, ny, Right));

    [Fact]
    public void RefusesValuesThatAreNotNumbersOrAMonitorWithoutSize()
    {
        Assert.Null(SecondScreen.ToPixel(double.NaN, 0.5, Right));
        Assert.Null(SecondScreen.ToPixel(0.5, double.PositiveInfinity, Right));
        Assert.Null(SecondScreen.ToPixel(0.5, 0.5, Right with { Width = 0 }));
    }

    [Theory]
    [InlineData("Virtual Display Driver", @"Root\MttVDD", true)]
    [InlineData("IddSampleDriver Device", @"ROOT\DISPLAY\0000", true)]
    [InlineData("Some Adapter", @"Root\MttVDD", true)]
    [InlineData("NVIDIA GeForce RTX 2070 SUPER", @"PCI\VEN_10DE&DEV_1E84", false)]
    [InlineData("Microsoft Basic Display Adapter", @"ROOT\BasicDisplay", false)]
    public void RecognisesOnlyTheVirtualDisplayDriversAdapter(string name, string id, bool expected) =>
        Assert.Equal(expected, SecondScreen.IsVirtualDisplay(name, id));

    [Fact]
    public void OffByDefaultAndNothingIsCapturedOrClicked()
    {
        var cfg = new AgentConfig();
        Assert.False(cfg.SecondScreen.Enabled);
        var (jpeg, state) = SecondScreen.Frame(cfg);
        Assert.Null(jpeg);
        Assert.Equal("off", state);
        Assert.False(SecondScreen.Input(cfg, "click", 0.5, 0.5));
    }

    [Fact]
    public void ThePhoneReachesOnlyThePictureAndTheTouchesNotTheStatus()
    {
        Assert.True(Lan.AllowedOverLan(new PathString("/api/screen/frame")));
        Assert.True(Lan.AllowedOverLan(new PathString("/api/screen/input")));
        Assert.False(Lan.AllowedOverLan(new PathString("/api/screen")));
    }
}
