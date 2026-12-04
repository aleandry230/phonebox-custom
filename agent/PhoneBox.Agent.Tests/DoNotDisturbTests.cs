using Microsoft.Extensions.Logging.Abstractions;
using PhoneBox.Agent;
using Xunit;

[Collection("DoNotDisturb state")] // the DND state and its hooks are static
public sealed class DoNotDisturbTests : IDisposable
{
    private int? _toasts;                 // the fake registry value
    private bool _discordMuted;           // the fake Discord mic
    private int _paused, _muteCalls;
    private bool _mediaPlaying = true;
    private bool _toastsFail;

    private readonly Func<int?>? _realRead = DoNotDisturb.ReadToasts;
    private readonly Action<int?>? _realWrite = DoNotDisturb.WriteToasts;

    private readonly AgentConfig _cfg = new() { Shortcuts = [new Shortcut { Id = "dnd", Label = "Non disturbare", Cmd = DoNotDisturb.Cmd, Toggle = true }] };

    public DoNotDisturbTests()
    {
        DoNotDisturb.Reset();
        DoNotDisturb.PauseMedia = () => { if (_mediaPlaying) { _mediaPlaying = false; _paused++; return Task.FromResult(true); } return Task.FromResult(false); };
        DoNotDisturb.SetDiscordMute = m => { _muteCalls++; if (_discordMuted == m) return Task.FromResult(false); _discordMuted = m; return Task.FromResult(true); };
        DoNotDisturb.ReadToasts = () => _toasts;
        DoNotDisturb.WriteToasts = v => { if (_toastsFail) throw new UnauthorizedAccessException("denied"); _toasts = v; };
    }

    public void Dispose()
    {
        DoNotDisturb.Reset();
        DoNotDisturb.PauseMedia = null;
        DoNotDisturb.SetDiscordMute = null;
        DoNotDisturb.ReadToasts = _realRead;
        DoNotDisturb.WriteToasts = _realWrite;
    }

    private string? Press() => Shortcuts.Run(_cfg, "dnd", NullLogger.Instance);

    [Fact]
    public void On_PausesMedia_MutesDiscord_TurnsToastsOff_AndTheKeyLightsUp()
    {
        Assert.Null(Press());
        Assert.Equal(1, _paused);
        Assert.True(_discordMuted);
        Assert.Equal(0, _toasts);
        Assert.True(DoNotDisturb.On);
        Assert.True(Shortcuts.State(_cfg.Shortcuts[0], null, null));
    }

    [Fact]
    public void Off_RestoresWhatItChanged_AndDoesNotResumeTheMusic()
    {
        _toasts = null;           // not set = toasts on
        Press();
        Press();
        Assert.Null(_toasts);     // the value is removed again, not left at 1
        Assert.False(_discordMuted);
        Assert.False(_mediaPlaying);
        Assert.False(DoNotDisturb.On);
        Assert.False(Shortcuts.State(_cfg.Shortcuts[0], null, null));
    }

    [Fact]
    public void Off_RestoresTheEarlierToastValue()
    {
        _toasts = 1;
        Press();
        Assert.Equal(0, _toasts);
        Press();
        Assert.Equal(1, _toasts);
    }

    [Fact]
    public void Off_LeavesAlone_WhatWasAlreadySetBeforeDnd()
    {
        _discordMuted = true;     // already muted by the user
        _toasts = 0;              // toasts already off
        Press();
        Press();
        Assert.True(_discordMuted);
        Assert.Equal(0, _toasts);
        Assert.Equal(1, _muteCalls); // only asked once, to mute: never an unmute
    }

    [Fact]
    public void Off_DoesNotOverwriteAToastValueTheUserChangedMeanwhile()
    {
        _toasts = null;
        Press();
        _toasts = 1;              // switched back on by hand while DND was on
        Press();
        Assert.Equal(1, _toasts);
    }

    [Fact]
    public void ADiscordThatCannotBeReached_DoesNotStopDnd()
    {
        DoNotDisturb.SetDiscordMute = _ => throw new InvalidOperationException("not connected");
        Assert.Null(Press());
        Assert.True(DoNotDisturb.On);
        Assert.Equal(0, _toasts);
    }

    [Fact]
    public void WithoutHooks_StillTogglesTheState()
    {
        DoNotDisturb.PauseMedia = null;
        DoNotDisturb.SetDiscordMute = null;
        DoNotDisturb.ReadToasts = null;
        DoNotDisturb.WriteToasts = null;
        Assert.Null(Press());
        Assert.True(DoNotDisturb.On);
        Assert.Null(Press());
        Assert.False(DoNotDisturb.On);
    }

    [Fact]
    public void ToastFailure_IsReported_ButDiscordAndMediaStillDone_AndOffStillWorks()
    {
        _toastsFail = true;
        Assert.Contains("denied", Press());
        Assert.True(DoNotDisturb.On);
        Assert.True(_discordMuted);
        Assert.Null(Press());
        Assert.False(_discordMuted);
        Assert.False(DoNotDisturb.On);
    }

    [Fact]
    public void States_ListsTheKey_EvenWithoutToggle()
    {
        _cfg.Shortcuts = [new Shortcut { Id = "dnd", Label = "x", Cmd = DoNotDisturb.Cmd }];
        Assert.False(Shortcuts.States(_cfg, null!, null!)!["dnd"]);
        Press();
        Assert.True(Shortcuts.States(_cfg, null!, null!)!["dnd"]);
    }
}

[CollectionDefinition("DoNotDisturb state", DisableParallelization = true)]
public sealed class DoNotDisturbStateCollection { }
