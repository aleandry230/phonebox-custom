// Deskmate interface translations for the release notes dialog in Settings › Updates (#1090). See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-night.js and uses its deep merge (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.updates.changelog": "See changelog",
      "s.upd.changelogTitle": "What's new",
      "s.upd.changelogLoading": "Loading the release notes…",
      "s.upd.changelogFailed": "Couldn't load the release notes.",
      "s.upd.changelogNone": "No newer releases.",
      "s.upd.changelogOlder": "Older releases are on GitHub"
    }
  },
  "it": {
    "strings": {
      "s.updates.changelog": "Vedi le novità",
      "s.upd.changelogTitle": "Novità",
      "s.upd.changelogLoading": "Caricamento delle note di rilascio…",
      "s.upd.changelogFailed": "Impossibile caricare le note di rilascio.",
      "s.upd.changelogNone": "Nessuna versione più recente.",
      "s.upd.changelogOlder": "Le versioni precedenti sono su GitHub"
    }
  }
}));
