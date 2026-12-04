#if WINDOWS
using System.IO.MemoryMappedFiles;
using System.Runtime.InteropServices;
#endif

namespace PhoneBox.Agent;

/// <summary>
/// Frames per second of the game in front, from RivaTuner Statistics Server's shared memory ("RTSSSharedMemoryV2",
/// layout from RTSS's public RTSSSharedMemory.h, v2.x). Header (DWORDs): 0 signature 'RTSS', 4 version, 8 dwAppEntrySize,
/// 12 dwAppArrOffset, 16 dwAppArrSize. App entry: 0 dwProcessID, 4 szName[260], 264 dwFlags, 268 dwTime0, 272 dwTime1,
/// 276 dwFrames, 280 dwFrameTime. FPS = 1000 * dwFrames / (dwTime1 - dwTime0). Parsing is separate from the Windows-only
/// reader so a fake buffer can test it.
/// </summary>
internal static class RtssFps
{
    internal const uint Signature = 0x52545353; // 'RTSS'
    internal const int HeaderSize = 20, ProcessIdOffset = 0, Time0Offset = 268, Time1Offset = 272, FramesOffset = 276, ReadSize = 284;
    private const int MaxApps = 1024; // RTSS allocates 256; a bogus count must not turn into a long loop

    internal delegate void ReadAt(long offset, Span<byte> dest);

    private static uint U32(ReadOnlySpan<byte> b, int at) => BitConverter.ToUInt32(b.Slice(at, 4));

    /// <summary>FPS of one app entry, or null while it has no complete measurement period.</summary>
    internal static double? EntryFps(ReadOnlySpan<byte> entry)
    {
        var (t0, t1, frames) = (U32(entry, Time0Offset), U32(entry, Time1Offset), U32(entry, FramesOffset));
        // dwTime0 must be non-zero (header comment); unsigned subtraction survives the millisecond counter wrapping
        return t0 == 0 || frames == 0 || t1 == t0 ? null : 1000.0 * frames / unchecked(t1 - t0);
    }

    /// <summary>
    /// The FPS of the entry owned by <paramref name="foregroundPid"/>, else of the entry measured most recently (largest
    /// dwTime1). Null when the memory isn't RTSS v2.x or no app has a measurement.
    /// </summary>
    internal static double? Pick(ReadAt read, int foregroundPid)
    {
        Span<byte> head = stackalloc byte[HeaderSize];
        read(0, head);
        var (entrySize, arrOffset, count) = (U32(head, 8), U32(head, 12), U32(head, 16));
        if (U32(head, 0) != Signature || U32(head, 4) >> 16 != 2 || entrySize < ReadSize || count > MaxApps) return null;

        Span<byte> entry = stackalloc byte[ReadSize];
        double? best = null;
        uint bestTime = 0;
        for (uint i = 0; i < count; i++)
        {
            read(arrOffset + (long)i * entrySize, entry);
            var pid = U32(entry, ProcessIdOffset);
            if (pid == 0 || EntryFps(entry) is not { } fps) continue;
            if (pid == (uint)foregroundPid) return fps;
            var t1 = U32(entry, Time1Offset);
            if (best is null || unchecked((int)(t1 - bestTime)) > 0) (best, bestTime) = (fps, t1);
        }
        return best;
    }

#if WINDOWS
    [DllImport("user32.dll")] private static extern nint GetForegroundWindow();
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(nint hwnd, out uint pid);

    /// <summary>
    /// Reads the mapping read-only. Never throws: without RTSS (no mapping) or on a bad read the answer is null, and the
    /// caller asks again later.
    /// </summary>
    internal sealed class Reader : IDisposable
    {
        private MemoryMappedFile? _file;
        private MemoryMappedViewAccessor? _view;
        private readonly byte[] _buf = new byte[ReadSize];

        public double? Sample()
        {
            try
            {
                _file ??= MemoryMappedFile.OpenExisting("RTSSSharedMemoryV2", MemoryMappedFileRights.Read);
                var view = _view ??= _file.CreateViewAccessor(0, 0, MemoryMappedFileAccess.Read);
                var hwnd = GetForegroundWindow();
                uint pid = 0;
                if (hwnd != 0) GetWindowThreadProcessId(hwnd, out pid);
                var fps = Pick((offset, dest) =>
                {
                    // the entry would run past the mapping (RTSS restarting with a smaller one)
                    if (offset + dest.Length > view.Capacity) throw new IOException("RTSS shared memory is smaller than its header says.");
                    view.ReadArray(offset, _buf, 0, dest.Length);
                    _buf.AsSpan(0, dest.Length).CopyTo(dest);
                }, (int)pid);
                if (fps is null) Dispose(); // no game, or RTSS restarted and this mapping is stale: open it afresh next time
                return fps;
            }
            catch
            {
                Dispose(); // RTSS not running (no mapping) or a bad read: open it again next time
                return null;
            }
        }

        public void Dispose()
        {
            _view?.Dispose();
            _file?.Dispose();
            _view = null;
            _file = null;
        }
    }
#endif
}
