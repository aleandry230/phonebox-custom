// Deskmate interface translations for the offline Prayer times widget. See docs/DEVELOPMENT.md for locale checks.
// Merged deeply into the other packs (check-release.py parses the JSON literal below).
function pbPrayerMerge(prev, extra) {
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
window.PhoneBoxLocaleData = Object.assign(pbPrayerMerge(window.PhoneBoxLocaleData || {}, {
  "it": {
    "panel": {
      "Prayer times": "Orari di preghiera",
      "Fajr": "Fajr",
      "Sunrise": "Alba",
      "Dhuhr": "Dhuhr",
      "Asr": "Asr",
      "Maghrib": "Maghrib",
      "Isha": "Isha",
      "Set a location in Weather or widget options": "Imposta una località in Meteo o nelle opzioni del widget",
      "Estimated (polar day/night)": "Stimato (giorno/notte polare)",
      "Invalid coordinates in Weather or widget options": "Coordinate non valide in Meteo o nelle opzioni del widget"
    },
    "catalog": {
      "Prayer times": "Orari di preghiera",
      "Daily Islamic prayer times calculated offline with a live countdown to the next prayer.": "Orari quotidiani di preghiera islamica calcolati offline con conto alla rovescia dal vivo.",
      "Calculation method": "Metodo di calcolo",
      "Muslim World League": "Lega Musulmana Mondiale",
      "ISNA": "ISNA",
      "Egyptian General Authority": "Autorità Generale Egiziana",
      "Umm al-Qura": "Umm al-Qura",
      "Karachi": "Karachi",
      "Asr method": "Metodo Asr",
      "Standard (Shafi'i / Maliki / Hanbali)": "Standard (Shafi'i / Maliki / Hanbali)",
      "Hanafi": "Hanafi",
      "High-latitude rule": "Regola alte latitudini",
      "Angle-based": "Basata sull'angolo",
      "Middle of the night": "Metà della notte",
      "Show Sunrise": "Mostra alba",
      "Latitude override (blank = Weather location)": "Latitudine personalizzata (vuoto = località Meteo)",
      "Longitude override (blank = Weather location)": "Longitudine personalizzata (vuoto = località Meteo)",
      "Diyanet": "Diyanet"
    }
  }
}));
