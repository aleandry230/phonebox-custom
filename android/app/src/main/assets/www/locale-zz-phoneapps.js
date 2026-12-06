// Deskmate interface translations for the Apps (this device) widget (#1201). See docs/DEVELOPMENT.md for the locale checks.
// Merged deeply into the other packs: a plain top-level assign would replace whole language entries.
function pbPhoneAppsMerge(prev, extra) {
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
window.PhoneBoxLocaleData = Object.assign(pbPhoneAppsMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "phoneapps.needsApp": "Open this page in the Deskmate app to see the device's apps",
      "phoneapps.updateApp": "Update the Deskmate app on this device to see its apps"
    }
  },
  "it": {
    "strings": {
      "phoneapps.needsApp": "Apri questa pagina nell’app Deskmate per vedere le app del dispositivo",
      "phoneapps.updateApp": "Aggiorna l’app Deskmate su questo dispositivo per vederne le app"
    },
    "catalog": {
      "Apps (this device)": "App (questo dispositivo)",
      "Launchable apps on this device, with search; tap one to open it. The list and icons come from the device and stay on it.": "Le app avviabili di questo dispositivo, con ricerca; tocca un’app per aprirla. L’elenco e le icone vengono dal dispositivo e restano lì.",
      "Apps": "App",
      "Launchable apps on this device, tap to open. A good first page when the panel is the home screen.": "Le app avviabili di questo dispositivo, tocca per aprire. Una buona prima pagina quando il pannello è la schermata Home."
    }
  }
}));
