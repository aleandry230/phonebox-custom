// Deskmate interface translations for the Second screen widget and its settings. See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-phoneapps.js and uses its deep merge (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbPhoneAppsMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "w.screen.starting": "Connecting to the second screen…",
      "w.screen.off": "Turn on Settings › Device › Second screen on the computer",
      "w.screen.unsupported": "The second screen works only with Windows",
      "w.screen.noMonitor": "No virtual monitor: install the Virtual Display Driver (Settings › Device › Second screen)",
      "w.screen.noPicture": "Windows is not showing this screen right now",
      "s.secondScreen.title": "Second screen",
      "s.secondScreen.enable": "Use the phone as an extra monitor",
      "s.secondScreen.hint": "Windows needs a monitor that is not there: the free <a href=\"https://github.com/VirtualDrivers/Virtual-Display-Driver/releases/latest\" target=\"_blank\" rel=\"noopener\">Virtual Display Driver</a> adds one. Download Virtual Driver Control from its latest release, open it, choose <b>Download &amp; install</b> and allow the Windows prompt; the new monitor then appears in Settings › System › Display, where you can place it and set its resolution. Then add the <b>Second screen</b> widget to a page: tap to click, drag to drag, hold to right-click.",
      "s.secondScreen.found": "Virtual monitor found: {name}, {w} × {h}",
      "s.secondScreen.missing": "No virtual monitor found: install the Virtual Display Driver (below)"
    }
  },
  "it": {
    "strings": {
      "w.screen.starting": "Connessione al secondo schermo…",
      "w.screen.off": "Attiva Impostazioni › Dispositivo › Secondo schermo sul computer",
      "w.screen.unsupported": "Il secondo schermo funziona solo con Windows",
      "w.screen.noMonitor": "Nessun monitor virtuale: installa il Virtual Display Driver (Impostazioni › Dispositivo › Secondo schermo)",
      "w.screen.noPicture": "Windows non sta mostrando questo schermo in questo momento",
      "s.secondScreen.title": "Secondo schermo",
      "s.secondScreen.enable": "Usa il telefono come monitor aggiuntivo",
      "s.secondScreen.hint": "Windows ha bisogno di un monitor che non c’è: il <a href=\"https://github.com/VirtualDrivers/Virtual-Display-Driver/releases/latest\" target=\"_blank\" rel=\"noopener\">Virtual Display Driver</a> gratuito ne aggiunge uno. Scarica Virtual Driver Control dall’ultima release, aprilo, scegli <b>Download &amp; install</b> e consenti la richiesta di Windows; il nuovo monitor compare poi in Impostazioni › Sistema › Schermo, dove puoi posizionarlo e sceglierne la risoluzione. Poi aggiungi il widget <b>Secondo schermo</b> a una pagina: tocca per fare clic, trascina per trascinare, tieni premuto per il clic destro.",
      "s.secondScreen.found": "Monitor virtuale trovato: {name}, {w} × {h}",
      "s.secondScreen.missing": "Nessun monitor virtuale trovato: installa il Virtual Display Driver (qui sotto)"
    },
    "catalog": {
      "Second screen": "Secondo schermo",
      "The phone as an extra monitor for Windows: shows the screen of the Virtual Display Driver and turns taps into clicks (tap to click, drag to drag, hold to right-click). Install the driver and turn this on in Settings › Device › Second screen.": "Il telefono come monitor aggiuntivo per Windows: mostra lo schermo del Virtual Display Driver e trasforma i tocchi in clic (tocca per fare clic, trascina per trascinare, tieni premuto per il clic destro). Installa il driver e attiva questa funzione in Impostazioni › Dispositivo › Secondo schermo."
    }
  }
}));
