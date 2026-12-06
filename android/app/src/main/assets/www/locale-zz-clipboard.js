// Deskmate interface translations for the Clipboard history widget. See docs/DEVELOPMENT.md for the locale checks.
// Merged deeply into the other packs: a plain top-level assign would replace whole language entries, and this file
// loads last among the locale-*.js files.
function pbClipboardMerge(prev, extra) {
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
window.PhoneBoxLocaleData = Object.assign(pbClipboardMerge(window.PhoneBoxLocaleData || {}, {
  "it": {
    "catalog": {
      "Clipboard history": "Cronologia degli appunti",
      "The last 10 texts copied on the computer (Windows), kept in memory only; copies Windows marks as private are skipped. Tap one to copy it again. Nothing is recorded until you switch it on.": "Gli ultimi 10 testi copiati sul computer (Windows), tenuti solo in memoria; le copie che Windows segna come private vengono saltate. Tocca un testo per copiarlo di nuovo. Non viene registrato nulla finché non lo attivi.",
      "Remember what is copied on the computer and show it on the phone, including passwords from apps that don't mark them private (in memory only, until you turn this off)": "Ricorda ciò che viene copiato sul computer e mostralo sul telefono, comprese le password delle app che non le segnano come private (solo in memoria, finché non lo disattivi)",
      "Also paste it into the window in front after a tap": "Incollalo anche nella finestra in primo piano dopo il tocco"
    },
    "panel": {
      "Clear": "Cancella",
      "Clipboard": "Appunti",
      "The computer refused it": "Il computer ha rifiutato",
      "The computer did not answer": "Il computer non ha risposto",
      "Clipboard history works on Windows": "La cronologia degli appunti funziona su Windows",
      "Turn on \"Remember what is copied\" in the widget's settings": "Attiva «Ricorda ciò che viene copiato» nelle impostazioni del widget",
      "Copy some text on the computer": "Copia del testo sul computer",
      "Pasted": "Incollato",
      "Copied on the computer": "Copiato sul computer"
    }
  }
}));
