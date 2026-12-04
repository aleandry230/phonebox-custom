using System.Collections.Concurrent;

namespace PhoneBox.Agent;

/// <summary>
/// The pictures users upload as a page's backdrop (Settings › Pages › Backdrop), one per page, kept under the config
/// folder as backdrops/&lt;page id&gt;.&lt;ext&gt;. Each page has its own <see cref="WallpaperStore"/> (same limits, same
/// type check on the bytes, same revision), so an animated WEBP is kept as it is and the panel animates it.
/// </summary>
public sealed class PageBackdropStore(string? dir = null)
{
    private readonly string _dir = dir ?? Path.Combine(AppPaths.ConfigDir, "backdrops");
    private readonly ConcurrentDictionary<string, WallpaperStore> _stores = new(StringComparer.Ordinal);

    public WallpaperStore For(string pageId) => _stores.GetOrAdd(SafeName(pageId), n => new WallpaperStore(_dir, n));

    public long? Revision(string pageId) => For(pageId).Revision();

    /// <summary>Deletes the pictures of pages that no longer exist.</summary>
    public void Cleanup(IEnumerable<string> livePageIds)
    {
        if (!Directory.Exists(_dir)) return;
        var keep = livePageIds.Select(SafeName).ToHashSet(StringComparer.Ordinal);
        try
        {
            foreach (var file in Directory.EnumerateFiles(_dir))
            {
                if (file.EndsWith(".tmp", StringComparison.OrdinalIgnoreCase)) continue;
                var name = Path.GetFileNameWithoutExtension(file);
                if (keep.Contains(name)) continue;
                if (_stores.TryGetValue(name, out var store)) store.Remove();
                else try { File.Delete(file); } catch { }
            }
        }
        catch { }
    }

    // Page ids are slugs already; this keeps ".." or "/" from ever becoming a path component.
    internal static string SafeName(string id) => string.Concat(id.Select(c => char.IsLetterOrDigit(c) || c is '-' or '_' ? c : '_'));
}
