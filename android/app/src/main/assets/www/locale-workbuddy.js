// Deskmate interface translations for WorkBuddy on the AI sessions widget: the verdict dot (main.js lightOf) and the
// two lines a WorkBuddy row can carry — how far its task list has got, and what its last turn changed.
// Also the settings page's Allow always switch and its list of remembered workspaces and tools (Forget, Forget all).
// See docs/DEVELOPMENT.md for the locale checks. Loaded before locale-zz-night.js, which must stay last.
//
// Keys are the English strings: the panel asks for a key and gets this language's text back, so every language must
// carry every key or the English one would show through in the middle of another language.
// Merged deeply, like locale-zz-night.js: a plain top-level assign replaces each language's whole entry, which would
// drop every panel string locale-existing.js filled in for that language.
function pbWorkBuddyMerge(prev, extra) {
  const next = { ...prev };
  for (const [lang, pack] of Object.entries(extra)) {
    const old = next[lang] || {};
    next[lang] = {
      ...old,
      ...(pack.strings && { strings: { ...old.strings, ...pack.strings } }),
      ...(pack.catalog && { catalog: { ...old.catalog, ...pack.catalog } }),
      ...(pack.panel && { panel: { ...old.panel, ...pack.panel } }),
    };
  }
  return next;
}
window.PhoneBoxLocaleData = Object.assign(pbWorkBuddyMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.workbuddy.alwaysAllow": "Offer Always allow on the phone for requests that only read files on this computer (reading, listing and searching them). The workspace and tool are remembered on this computer, and later requests that match are allowed without a card.",
      "s.workbuddy.alwaysList": "Allowed always (workspace and tool)",
      "s.workbuddy.alwaysNone": "Nothing is remembered.",
      "s.workbuddy.alwaysForget": "Forget",
      "s.workbuddy.alwaysForgetAll": "Forget all",
      "s.workbuddy.alwaysError": "Could not read or change the list of what is allowed always"
    }
  },
  "it": {
    "panel": {
      "All clear": "Tutto a posto",
      "Work in progress": "Lavoro in corso",
      "Needs attention": "Richiede attenzione",
      "{done}/{total} steps": "{done}/{total} passi",
      "Steps": "Passi",
      "changed {n} files · +{add} −{del}": "{n} file modificati · +{add} −{del}",
      "{n} more files": "altri {n} file",
      "WorkBuddy usage": "Utilizzo di WorkBuddy",
      "This month": "Questo mese",
      "Busiest models, all time": "Modelli più usati, da sempre",
      "{n} tokens": "{n} token",
      "{n} credits": "{n} crediti",
      "{n} calls": "{n} chiamate"
    },
    "strings": {
      "s.workbuddy.alwaysAllow": "Offri «Consenti sempre» sul telefono per le richieste che leggono solo file di questo computer (leggerli, elencarli e cercarvi). Lo spazio di lavoro e lo strumento vengono ricordati su questo computer, e le richieste successive che corrispondono sono consentite senza scheda.",
      "s.workbuddy.alwaysList": "Consentiti sempre (spazio di lavoro e strumento)",
      "s.workbuddy.alwaysNone": "Nulla è memorizzato.",
      "s.workbuddy.alwaysForget": "Dimentica",
      "s.workbuddy.alwaysForgetAll": "Dimentica tutto",
      "s.workbuddy.alwaysError": "Impossibile leggere o modificare l'elenco di ciò che è consentito sempre"
    }
  }
}));
