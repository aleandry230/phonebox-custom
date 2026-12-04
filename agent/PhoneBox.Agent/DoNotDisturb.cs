using Microsoft.Win32;

namespace PhoneBox.Agent;

/// <summary>
/// builtin:dnd, a "Non disturbare" toggle. On: pauses the playing media, mutes the Discord mic (needs discord.allowControl)
/// and, on Windows, turns the notification toasts off. Off: puts back only what it changed (toasts, the Discord mute); it
/// never resumes the music. The state lives in memory: after an agent restart DND reads as off.
/// </summary>
public static class DoNotDisturb
{
    public const string Cmd = "builtin:dnd";

    private const string ToastKey = @"Software\Microsoft\Windows\CurrentVersion\Notifications\Settings";
    private const string ToastValue = "NOC_GLOBAL_SETTING_TOASTS_ENABLED";

    // The monitors hook themselves in when they start; a test replaces all four. Anything not hooked in is skipped.
    internal static Func<Task<bool>>? PauseMedia { get; set; }
    /// <summary>Mutes (true) or unmutes (false) the Discord mic; true when it changed something.</summary>
    internal static Func<bool, Task<bool>>? SetDiscordMute { get; set; }
    /// <summary>The toasts value: null when it is not set (Windows then shows toasts), 0 off, 1 on.</summary>
    internal static Func<int?>? ReadToasts { get; set; } = OperatingSystem.IsWindows() ? RegRead : null;
    internal static Action<int?>? WriteToasts { get; set; } = OperatingSystem.IsWindows() ? RegWrite : null;

    /// <summary>What DND changed, to be put back.</summary>
    private sealed record Saved(bool ToastsChanged, int? ToastsBefore, bool DiscordMuted);

    private static readonly object Gate = new();
    private static Saved? _on;

    public static bool On { get { lock (Gate) return _on is not null; } }

    /// <returns>An error message when the toasts could not be switched, or null.</returns>
    public static string? Toggle()
    {
        lock (Gate) return _on is null ? Enable() : Disable();
    }

    private static string? Enable()
    {
        string? error = null;
        // best effort: no media, or Discord closed or not allowed to be controlled, does not stop the rest
        if (PauseMedia is { } pause) Wait(pause, false);
        var muted = SetDiscordMute is { } mute && Wait(() => mute(true), false);
        int? before = null;
        var toasts = false;
        if (ReadToasts is { } read && WriteToasts is { } write)
        {
            try
            {
                before = read();
                if (before != 0) { write(0); toasts = true; }
            }
            catch (Exception ex) { error = $"could not turn the notifications off: {ex.Message}"; }
        }
        _on = new Saved(toasts, before, muted);
        return error;
    }

    private static string? Disable()
    {
        var saved = _on!;
        _on = null;
        string? error = null;
        if (saved.DiscordMuted && SetDiscordMute is { } mute) Wait(() => mute(false), false);
        if (saved.ToastsChanged && ReadToasts is { } read && WriteToasts is { } write)
        {
            try
            {
                // not over a value the user switched in the meantime
                if (read() == 0) write(saved.ToastsBefore);
            }
            catch (Exception ex) { error = $"could not turn the notifications back on: {ex.Message}"; }
        }
        return error;
    }

    /// <summary>Runs an async step from the shortcut's synchronous path; a step that fails or hangs counts as "nothing changed".</summary>
    private static T Wait<T>(Func<Task<T>> step, T otherwise)
    {
        try
        {
            var task = Task.Run(step);
            return task.Wait(TimeSpan.FromSeconds(5)) ? task.Result : otherwise;
        }
        catch { return otherwise; }
    }

    private static int? RegRead()
    {
        if (!OperatingSystem.IsWindows()) return null;
        using var key = Registry.CurrentUser.OpenSubKey(ToastKey);
        return key?.GetValue(ToastValue) as int?;
    }

    private static void RegWrite(int? value)
    {
        if (!OperatingSystem.IsWindows()) return;
        using var key = Registry.CurrentUser.CreateSubKey(ToastKey);
        if (value is { } v) key.SetValue(ToastValue, v, RegistryValueKind.DWord);
        else key.DeleteValue(ToastValue, false);
    }

    /// <summary>Back to off without touching anything (tests).</summary>
    internal static void Reset() { lock (Gate) _on = null; }
}
