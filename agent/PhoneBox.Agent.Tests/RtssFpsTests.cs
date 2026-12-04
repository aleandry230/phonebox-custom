using PhoneBox.Agent;
using Xunit;

/// <summary>The FPS of the game in front from RTSS's shared memory layout (v2.x), on a fake buffer.</summary>
public sealed class RtssFpsTests
{
    private const int Entry = 9000, ArrOffset = 1000;

    private static byte[] Memory(params (uint Pid, uint T0, uint T1, uint Frames)[] apps)
    {
        var b = new byte[ArrOffset + 4 * Entry];
        void Put(int at, uint v) => BitConverter.TryWriteBytes(b.AsSpan(at, 4), v);
        Put(0, RtssFps.Signature); Put(4, 0x0002000F); Put(8, Entry); Put(12, ArrOffset); Put(16, 4);
        for (var i = 0; i < apps.Length; i++)
        {
            var at = ArrOffset + i * Entry;
            Put(at, apps[i].Pid); Put(at + 268, apps[i].T0); Put(at + 272, apps[i].T1); Put(at + 276, apps[i].Frames);
        }
        return b;
    }

    private static double? Pick(byte[] mem, int fg) =>
        RtssFps.Pick((o, d) => mem.AsSpan((int)o, d.Length).CopyTo(d), fg);

    [Fact]
    public void FpsIsFramesOverThePeriod() =>
        Assert.Equal(60, Pick(Memory((10, 5000, 6000, 60)), 0));

    [Fact]
    public void TheForegroundProcessWinsOverTheNewestEntry()
    {
        var mem = Memory((10, 5000, 6000, 144), (20, 6000, 7000, 30));
        Assert.Equal(30, Pick(mem, 20));
        Assert.Equal(144, Pick(mem, 10));
    }

    [Fact]
    public void WithoutAForegroundMatchTheMostRecentEntryWins() =>
        Assert.Equal(30, Pick(Memory((10, 5000, 6000, 144), (20, 6000, 7000, 30)), 99));

    [Fact]
    public void TheMillisecondCounterWrappingStillGivesTheRate() =>
        Assert.Equal(50, Pick(Memory((10, uint.MaxValue - 499, 500, 50)), 10)!.Value, 6);

    [Fact]
    public void EntriesWithoutAMeasurementAreSkipped() =>
        Assert.Null(Pick(Memory((0, 5000, 6000, 60), (10, 0, 6000, 60), (11, 5000, 5000, 60), (12, 5000, 6000, 0)), 10));

    [Fact]
    public void ForeignOrUninitializedMemoryGivesNothing()
    {
        var mem = Memory((10, 5000, 6000, 60));
        mem[0] = 0xAD; // not 'RTSS' (0xDEAD marks a server shutting down)
        Assert.Null(Pick(mem, 10));
        Assert.Null(Pick(new byte[ArrOffset + 4 * Entry], 10));
    }
}
