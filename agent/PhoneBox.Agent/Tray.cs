using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.Resources;
using System.Windows.Forms;

namespace PhoneBox.Agent;

/// <summary>System tray icon: status, settings, updates, logs, start with Windows, restart, quit.</summary>
public sealed class Tray : IHostedService
{
    private readonly string SettingsUrl;

    private readonly IHostApplicationLifetime _life;
    private readonly AdbReverse _adb;
    private readonly ConfigStore _config;
    private readonly UpdateService _updates;
    private static readonly ResourceManager Strings = new("PhoneBox.Agent.TrayStrings", typeof(Tray).Assembly);
    private Thread? _thread;
    private ApplicationContext? _ctx;
    private Control? _invoker;
    private NotifyIcon? _icon;

    public Tray(IHostApplicationLifetime life, AdbReverse adb, AgentEndpoint endpoint, ConfigStore config, UpdateService updates)
    {
        SettingsUrl = endpoint.SettingsUrl;
        _life = life;
        _adb = adb;
        _config = config;
        _updates = updates;
    }

    public Task StartAsync(CancellationToken ct)
    {
        _thread = new Thread(Run) { IsBackground = true, Name = "tray" };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken ct)
    {
        try { _invoker?.BeginInvoke(() => { if (_icon != null) _icon.Visible = false; _ctx?.ExitThread(); }); } catch { }
        return Task.CompletedTask;
    }

    private CultureInfo UiCulture() => Culture(_config);

    private static CultureInfo Culture(ConfigStore config) => config.Get().Display.Language switch
    {
        "auto" => CultureInfo.CurrentUICulture,
        "zh" => CultureInfo.GetCultureInfo("zh-Hans"),
        var language => CultureInfo.GetCultureInfo(language),
    };

    /// <summary>Says why the agent stops before it starts (#710): its port is taken, by <paramref name="program"/> when known, or reserved.</summary>
    public static void ShowPortProblem(ConfigStore config, int port, string? program, bool reserved)
    {
        var culture = Culture(config);
        var text = program is not null ? string.Format(culture, Text("portTaken", culture), port, program)
            : string.Format(culture, Text(reserved ? "portReserved" : "portTakenUnknown", culture), port);
        var options = culture.TextInfo.IsRightToLeft ? MessageBoxOptions.RightAlign | MessageBoxOptions.RtlReading : 0;
        Application.EnableVisualStyles();
        MessageBox.Show(text, "Deskmate", MessageBoxButtons.OK, MessageBoxIcon.Error, MessageBoxDefaultButton.Button1, options);
    }

    private static string Text(string key, CultureInfo culture) =>
        Strings.GetString(key, culture) ?? throw new MissingManifestResourceException(key);

    // USB or Wi-Fi, like the settings badge (#1161)
    private string? Via() => ApprovalStore.LinkVia(_adb.Connected);

    private string Tooltip(CultureInfo culture) =>
        Text(Via() is null ? "tooltipWaiting" : "tooltipConnected", culture);

    private string Status(CultureInfo culture) => Via() switch
    {
        null => Text("disconnected", culture),
        "USB" => string.Format(culture, Text("connected", culture), _adb.Devices),
        var via => string.Format(culture, Text("connected", culture), via),
    };

    private void Run()
    {
        Application.EnableVisualStyles();
        // Invisible control used to marshal calls onto this UI thread (its handle is created here).
        var host = new Control();
        _ = host.Handle;
        _invoker = host;
        _ctx = new ApplicationContext();

        using var iconStream = AppPaths.Resource("phonebox.ico");
        var status = new ToolStripMenuItem { Enabled = false };
        var autostart = new ToolStripMenuItem();
        autostart.Click += (_, _) => { ToggleAutostart(UiCulture()); autostart.Checked = File.Exists(AppPaths.StartupShortcut); };

        var menu = new ContextMenuStrip();
        menu.Items.Add(new ToolStripMenuItem($"Deskmate {AppPaths.Version}") { Enabled = false });
        menu.Items.Add(status);
        menu.Items.Add(new ToolStripSeparator());
        var settings = new ToolStripMenuItem("", null, (_, _) => OpenUrl(SettingsUrl)) { Font = new Font(menu.Font, FontStyle.Bold) };
        menu.Items.Add(settings);
        // cancelled while Windows is ending the session (no adb is started then, for at most a minute): nothing to show
        var openPanel = menu.Items.Add("", null, async (_, _) => { try { await _adb.OpenPanelAsync(); } catch (OperationCanceledException) { } });
        menu.Items.Add(new ToolStripSeparator());
        var checkUpdates = menu.Items.Add("", null, async (_, _) => { try { await CheckUpdatesAsync(); } catch { } }); // async void: nothing may escape
        var openLog = menu.Items.Add("", null, (_, _) => Open("notepad.exe", AppPaths.LogPath));
        menu.Items.Add(autostart);
        menu.Items.Add(new ToolStripSeparator());
        var restart = menu.Items.Add("", null, (_, _) => { AppRestart.Requested = true; _life.StopApplication(); });
        var quit = menu.Items.Add("", null, (_, _) => _life.StopApplication());
        menu.Opening += (_, _) =>
        {
            var culture = UiCulture();
            menu.RightToLeft = culture.TextInfo.IsRightToLeft ? RightToLeft.Yes : RightToLeft.No;
            settings.Text = Text("settings", culture);
            openPanel.Text = Text("openPanel", culture);
            checkUpdates.Text = Text("checkUpdates", culture);
            openLog.Text = Text("openLog", culture);
            autostart.Text = Text("autostart", culture);
            restart.Text = Text("restart", culture);
            quit.Text = Text("quit", culture);
            status.Text = Status(culture);
            _icon!.Text = Tooltip(culture);
            autostart.Checked = File.Exists(AppPaths.StartupShortcut);
        };

        _icon = new NotifyIcon
        {
            Icon = iconStream is null ? SystemIcons.Application : new Icon(iconStream, 32, 32),
            Text = Tooltip(UiCulture()),
            ContextMenuStrip = menu,
            Visible = true,
        };
        _icon.DoubleClick += (_, _) => OpenUrl(SettingsUrl);
        // the only balloon is the update check's: a click shows the update (or its error) in Settings
        _icon.BalloonTipClicked += (_, _) => OpenUrl(SettingsUrl);
        _adb.StateChanged += () =>
        {
            try { host.BeginInvoke(() => _icon.Text = Tooltip(UiCulture())); } catch { }
        };
        // a Wi-Fi phone coming or going raises no adb event: look again every few seconds (#1161)
        using var linkTimer = new System.Windows.Forms.Timer { Interval = 3000 };
        linkTimer.Tick += (_, _) =>
        {
            var text = Tooltip(UiCulture());
            if (_icon.Text != text) _icon.Text = text;
        };
        linkTimer.Start();

        Application.Run(_ctx);
        _icon.Visible = false;
        _icon.Dispose();
    }

    /// <summary>Tray › Check for updates: asks GitHub now and says the result in a balloon (installing stays in Settings).</summary>
    private async Task CheckUpdatesAsync()
    {
        await _updates.CheckAsync(); // a failure is kept in the status, not thrown
        var s = _updates.Status();
        var culture = UiCulture();
        var (text, icon) = s.AgentUpdate || s.AppUpdate ? (string.Format(culture, Text("updateAvailable", culture), s.Latest), ToolTipIcon.Info)
            : s.Error is { } error ? (string.Format(culture, Text("updateFailed", culture), error), ToolTipIcon.Warning)
            : (string.Format(culture, Text("upToDate", culture), s.AgentVersion), ToolTipIcon.Info);
        _icon?.ShowBalloonTip(8000, "Deskmate", text, icon);
    }

    private static void OpenUrl(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
    }

    private static void Open(string app, string path)
    {
        try { Process.Start(new ProcessStartInfo(app, $"\"{path}\"") { UseShellExecute = true }); } catch { }
    }

    /// <summary>Adds/removes a Startup-folder shortcut (only when the user clicks the menu item).</summary>
    private static void ToggleAutostart(CultureInfo culture)
    {
        try
        {
            if (File.Exists(AppPaths.StartupShortcut)) { File.Delete(AppPaths.StartupShortcut); return; }
            var shellType = Type.GetTypeFromProgID("WScript.Shell")!;
            dynamic shell = Activator.CreateInstance(shellType)!;
            dynamic lnk = shell.CreateShortcut(AppPaths.StartupShortcut);
            lnk.TargetPath = Environment.ProcessPath;
            lnk.WorkingDirectory = Path.GetDirectoryName(Environment.ProcessPath);
            lnk.Description = "Deskmate agent";
            lnk.Save();
        }
        catch (Exception ex)
        {
            var options = culture.TextInfo.IsRightToLeft ? MessageBoxOptions.RightAlign | MessageBoxOptions.RtlReading : 0;
            MessageBox.Show(string.Format(culture, Text("autostartError", culture), ex.Message), "Deskmate",
                MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1, options);
        }
    }
}

/// <summary>Windows has the tray icon above; the macOS menu bar icon lives in Unix/Tray.cs and Unix/MacMenuBar.cs.</summary>
public static class MenuBarHost
{
    public static bool TryRun(WebApplication app, string[] args, AgentEndpoint endpoint, string configDir) => false;
}
