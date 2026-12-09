using System.Runtime.InteropServices;

namespace PhoneBox.Agent;

/// <summary>Settings › General › Second screen (Windows; off by default).</summary>
public sealed class SecondScreenConfig
{
    public bool Enabled { get; set; }
}

/// <summary>
/// Second screen (Second screen widget): the phone shows the monitor of the Virtual Display Driver
/// (github.com/VirtualDrivers/Virtual-Display-Driver, installed by the user; Deskmate ships no driver) and its touches
/// click on it. Nothing runs in the background: each frame request captures one picture, so the monitor is captured only
/// while a phone is looking at it.
/// </summary>
public static class SecondScreen
{
    internal const string DriverUrl = "https://github.com/VirtualDrivers/Virtual-Display-Driver/releases/latest";

    internal readonly record struct Monitor(string Name, int Left, int Top, int Width, int Height);

    /// <summary>The Virtual Display Driver's adapter: its Device Manager name, its hardware id, or the IddSampleDriver older builds were called.</summary>
    internal static bool IsVirtualDisplay(string adapterName, string adapterId) =>
        adapterName.Contains("Virtual Display", StringComparison.OrdinalIgnoreCase)
        || adapterId.Contains("MttVDD", StringComparison.OrdinalIgnoreCase)
        || adapterName.Contains("IddSampleDriver", StringComparison.OrdinalIgnoreCase)
        || adapterId.Contains("IddSampleDriver", StringComparison.OrdinalIgnoreCase);

    /// <summary>A point the phone gives as a fraction of the picture (0..1) in the monitor's desktop pixels, kept on the
    /// monitor; null when it is not a number or the monitor has no size.</summary>
    internal static (int X, int Y)? ToPixel(double nx, double ny, Monitor m)
    {
        if (!double.IsFinite(nx) || !double.IsFinite(ny) || m.Width <= 0 || m.Height <= 0) return null;
        return (m.Left + (int)Math.Clamp(Math.Floor(nx * m.Width), 0, m.Width - 1),
                m.Top + (int)Math.Clamp(Math.Floor(ny * m.Height), 0, m.Height - 1));
    }

    private static readonly Lock Gate = new();

    /// <summary>For the settings page: whether the driver's monitor is there.</summary>
    public static object Status() => Find() is { } m
        ? new { supported = Supported, found = true, name = m.Name, width = m.Width, height = m.Height, driverUrl = DriverUrl }
        : new { supported = Supported, found = false, name = "", width = 0, height = 0, driverUrl = DriverUrl };

    /// <summary>The picture for the phone, or a state: "off" (Settings), "unsupported" (not Windows), "no-monitor" (driver
    /// missing or its monitor turned off), "no-picture" (Windows refused, e.g. while the secure desktop is up).</summary>
    public static (byte[]? Jpeg, string State) Frame(AgentConfig cfg)
    {
        if (!cfg.SecondScreen.Enabled) return (null, "off");
        if (!Supported) return (null, "unsupported");
        if (Find() is not { } m) return (null, "no-monitor");
        lock (Gate) return Capture(m) is { } jpeg ? (jpeg, "live") : (null, "no-picture");
    }

    /// <summary>A touch on the picture: "move" (the pointer only), "click", "down" / "up" (a drag), "right" (right click).</summary>
    public static bool Input(AgentConfig cfg, string? type, double x, double y)
    {
        if (!cfg.SecondScreen.Enabled || type is not ("move" or "click" or "down" or "up" or "right")) return false;
        if (Find() is not { } m || ToPixel(x, y, m) is not { } p || !MoveTo(p.X, p.Y)) return false;
        switch (type)
        {
            case "click": KeySender.MouseClick(); break;
            case "down": KeySender.MouseDown(); break;
            case "up": KeySender.MouseUp(); break;
            case "right": KeySender.MouseRightClick(); break;
        }
        return true;
    }

#if WINDOWS
    private static readonly bool Supported = true;
    private static readonly nint PerMonitorAwareV2 = -4;

    internal static Monitor? Find()
    {
        var dd = new DISPLAY_DEVICE { cb = Marshal.SizeOf<DISPLAY_DEVICE>() };
        for (uint i = 0; EnumDisplayDevicesW(null, i, ref dd, 0); i++, dd.cb = Marshal.SizeOf<DISPLAY_DEVICE>())
        {
            if ((dd.StateFlags & 1 /* ATTACHED_TO_DESKTOP */) == 0 || !IsVirtualDisplay(dd.DeviceString, dd.DeviceID)) continue;
            var dm = new DEVMODE { dmSize = (short)Marshal.SizeOf<DEVMODE>() };
            if (!EnumDisplaySettingsW(dd.DeviceName, -1 /* ENUM_CURRENT_SETTINGS */, ref dm) || dm.dmPelsWidth <= 0) continue;
            return new Monitor(dd.DeviceString, dm.dmPositionX, dm.dmPositionY, dm.dmPelsWidth, dm.dmPelsHeight);
        }
        return null;
    }

    // shortcut: GDI copy + one JPEG per request (about 10 pictures a second, no cursor drawn); move to Windows.Graphics.Capture
    // and H.264 if the latency, the bandwidth or the CPU cost matter.
    private static byte[]? Capture(Monitor m)
    {
        // desktop pixels whatever DPI awareness the process has, so the copy and the clicks line up on scaled monitors
        var old = SetThreadDpiAwarenessContext(PerMonitorAwareV2);
        try
        {
            using var bmp = new System.Drawing.Bitmap(m.Width, m.Height, System.Drawing.Imaging.PixelFormat.Format24bppRgb);
            using (var g = System.Drawing.Graphics.FromImage(bmp))
                g.CopyFromScreen(m.Left, m.Top, 0, 0, new System.Drawing.Size(m.Width, m.Height));
            var codec = System.Drawing.Imaging.ImageCodecInfo.GetImageEncoders().First(c => c.FormatID == System.Drawing.Imaging.ImageFormat.Jpeg.Guid);
            using var ps = new System.Drawing.Imaging.EncoderParameters(1);
            ps.Param[0] = new System.Drawing.Imaging.EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 70L);
            using var ms = new MemoryStream();
            bmp.Save(ms, codec, ps);
            return ms.ToArray();
        }
        catch (System.ComponentModel.Win32Exception) { return null; } // the secure desktop (UAC, lock screen) can't be copied
        catch (ExternalException) { return null; }
        finally { if (old != 0) SetThreadDpiAwarenessContext(old); }
    }

    private static bool MoveTo(int x, int y)
    {
        var old = SetThreadDpiAwarenessContext(PerMonitorAwareV2);
        try { return SetCursorPos(x, y); }
        finally { if (old != 0) SetThreadDpiAwarenessContext(old); }
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern bool EnumDisplayDevicesW(string? device, uint index, ref DISPLAY_DEVICE dd, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern bool EnumDisplaySettingsW(string device, int mode, ref DEVMODE dm);
    [DllImport("user32.dll")] private static extern nint SetThreadDpiAwarenessContext(nint context);
    [DllImport("user32.dll")] private static extern bool SetCursorPos(int x, int y);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct DISPLAY_DEVICE
    {
        public int cb;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString;
        public int StateFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct DEVMODE
    {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
        public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra;
        public int dmFields, dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
        public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
        public short dmLogPixels;
        public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
        public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
    }
#else
    private static readonly bool Supported = false;
    internal static Monitor? Find() => null;
    private static byte[]? Capture(Monitor m) => null;
    private static bool MoveTo(int x, int y) => false;
#endif
}
