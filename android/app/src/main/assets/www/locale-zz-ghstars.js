'use strict';
// Deskmate interface translations for the GitHub stars widget. See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-night.js and uses its deep merge (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "w.ghstars.title": "GitHub stars",
      "w.ghstars.today": "{n} today",
      "w.ghstars.days": "{n} in {d} days",
      "w.ghstars.none": "List repositories (owner/name) in the widget's options",
      "w.ghstars.invalid": "Not a repository: use owner/name",
      "w.ghstars.notFound": "Not found, or not public",
      "w.ghstars.rateLimited": "GitHub's hourly limit is reached; it tries again later",
      "w.ghstars.network": "GitHub could not be reached",
      "w.ghstars.tooMany": "Over 8 repositories in all: not read",
      "w.ghstars.other": "GitHub did not answer as expected"
    }
  },
  "it": {
    "strings": {
      "w.ghstars.title": "Stelle GitHub",
      "w.ghstars.today": "{n} oggi",
      "w.ghstars.days": "{n} in {d} giorni",
      "w.ghstars.none": "Elenca i repository (proprietario/nome) nelle opzioni del widget",
      "w.ghstars.invalid": "Non è un repository: usa proprietario/nome",
      "w.ghstars.notFound": "Non trovato o non pubblico",
      "w.ghstars.rateLimited": "Raggiunto il limite orario di GitHub; nuovo tentativo più tardi",
      "w.ghstars.network": "GitHub non è raggiungibile",
      "w.ghstars.tooMany": "Più di 8 repository in tutto: non letto",
      "w.ghstars.other": "GitHub non ha risposto come previsto"
    },
    "catalog": {
      "GitHub stars": "Stelle GitHub",
      "The star counts of the public GitHub repositories you list, with the change since yesterday and over the last week.": "Le stelle dei repository GitHub pubblici che elenchi, con la variazione da ieri e nell’ultima settimana.",
      "Repositories (owner/name, one per line; up to 8)": "Repository (proprietario/nome, uno per riga; fino a 8)",
      "Show the changes": "Mostra le variazioni"
    }
  }
}));
