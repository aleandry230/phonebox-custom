// Deskmate interface translations for the Bambu Lab printer widget and its settings (docs/BAMBU.md). See
// docs/DEVELOPMENT.md for the locale checks. Merged deeply into the other packs like locale-zz-night.js: a plain top-level
// assign would replace whole language entries (check-release.py parses the literal below).
function pbBambuMerge(prev, extra) {
  const next = { ...prev };
  for (const [lang, pack] of Object.entries(extra)) {
    const old = next[lang] || {};
    next[lang] = {
      ...old,
      ...(pack.strings && { strings: { ...old.strings, ...pack.strings } }),
      ...(pack.catalog && { catalog: { ...old.catalog, ...pack.catalog } }),
    };
  }
  return next;
}
window.PhoneBoxLocaleData = Object.assign(pbBambuMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.bambu.title": "Bambu Lab printers",
      "s.bambu.enable": "Connect to Bambu Lab printers (for the Bambu Lab printer widget)",
      "s.bambu.hint": "The agent reads each printer's reports over your local network. It never starts, stops or changes a print, and nothing goes to Bambu's cloud. Enter the IP address, the serial number and the LAN access code from the printer's screen, then press Test to pin the printer's certificate. The access code never reaches the phone. See docs/BAMBU.md.",
      "s.bambu.add": "＋ Add a printer",
      "s.bambu.name": "Name",
      "s.bambu.host": "IP address",
      "s.bambu.serial": "Serial number",
      "s.bambu.code": "LAN access code",
      "s.bambu.pin": "Certificate:",
      "s.bambu.noPin": "not read yet, press Test",
      "s.bambu.testOk": "Connected, certificate pinned. Save to keep it.",
      "s.bambu.pinChanged": "The printer presented a different certificate than the pinned one (after a firmware update?), so nothing was sent. Pin the new one only if this is your printer.",
      "s.bambu.repin": "Pin the new certificate",
      "s.bambu.pinRead": "Certificate read and shown below; nothing else was sent. Press Test again to log in with the access code.",
      "s.bambu.repinned": "New certificate pinned. Save, then press Test to check it.",
      "w.bambu.turnOn": "Turn on Bambu Lab printers in Settings › General",
      "w.bambu.none": "Add a printer in Settings › General",
      "w.bambu.notFound": "No printer with this name",
      "w.bambu.off": "Off",
      "w.bambu.printing": "Printing",
      "w.bambu.preparing": "Preparing",
      "w.bambu.paused": "Paused",
      "w.bambu.finished": "Finished",
      "w.bambu.failed": "Failed",
      "w.bambu.idle": "Idle",
      "w.bambu.left": "{dur} left",
      "w.bambu.done": "done at {time}",
      "w.bambu.layer": "Layer {n}/{total}",
      "w.bambu.nozzle": "Nozzle",
      "w.bambu.bed": "Bed",
      "w.bambu.chamber": "Chamber",
      "w.bambu.error": "Printer error {code}",
      "w.bambu.stale": "Could not refresh; last update {age}",
      "w.bambu.err.network": "The printer could not be reached. Check its IP address and that it is on.",
      "w.bambu.err.tls": "A secure connection to the printer could not be made. Check the address and press Test in Settings again.",
      "w.bambu.err.pinChanged": "The printer's certificate is not the pinned one. Press Test in Settings again.",
      "w.bambu.err.auth": "The printer refused the access code. Check it on the printer's screen.",
      "w.bambu.err.config": "Enter the IP address, serial number and access code, then press Test.",
      "w.bambu.err.notLocal": "This address is not on your local network. Enter the printer's local IP address.",
      "w.bambu.err.other": "The connection failed. On newer firmware, turn on LAN Only mode and Developer Mode."
    }
  },
  "it": {
    "strings": {
      "s.bambu.title": "Stampanti Bambu Lab",
      "s.bambu.enable": "Collegati alle stampanti Bambu Lab (per il widget Stampante Bambu Lab)",
      "s.bambu.hint": "L’agente legge i rapporti di ogni stampante attraverso la rete locale. Non avvia, ferma né modifica mai una stampa, e niente va al cloud di Bambu. Inserisci l’indirizzo IP, il numero di serie e il codice di accesso LAN mostrati sullo schermo della stampante, poi premi Prova per fissarne il certificato. Il codice di accesso non arriva mai al telefono. Vedi docs/BAMBU.md.",
      "s.bambu.add": "＋ Aggiungi una stampante",
      "s.bambu.name": "Nome",
      "s.bambu.host": "Indirizzo IP",
      "s.bambu.serial": "Numero di serie",
      "s.bambu.code": "Codice di accesso LAN",
      "s.bambu.pin": "Certificato:",
      "s.bambu.noPin": "non ancora letto, premi Prova",
      "s.bambu.testOk": "Connessa, certificato fissato. Salva per mantenerlo.",
      "s.bambu.pinChanged": "La stampante ha presentato un certificato diverso da quello fissato (dopo un aggiornamento del firmware?), quindi non è stato inviato nulla. Fissa il nuovo solo se è la tua stampante.",
      "s.bambu.repin": "Fissa il nuovo certificato",
      "s.bambu.pinRead": "Certificato letto e mostrato qui sotto; non è stato inviato nient'altro. Premi di nuovo Prova per accedere con il codice di accesso.",
      "s.bambu.repinned": "Nuovo certificato fissato. Salva, poi premi Prova per verificarlo.",
      "w.bambu.turnOn": "Attiva le stampanti Bambu Lab in Impostazioni › Generali",
      "w.bambu.none": "Aggiungi una stampante in Impostazioni › Generali",
      "w.bambu.notFound": "Nessuna stampante con questo nome",
      "w.bambu.off": "Spenta",
      "w.bambu.printing": "In stampa",
      "w.bambu.preparing": "In preparazione",
      "w.bambu.paused": "In pausa",
      "w.bambu.finished": "Completata",
      "w.bambu.failed": "Non riuscita",
      "w.bambu.idle": "Inattiva",
      "w.bambu.left": "mancano {dur}",
      "w.bambu.done": "finisce alle {time}",
      "w.bambu.layer": "Strato {n}/{total}",
      "w.bambu.nozzle": "Ugello",
      "w.bambu.bed": "Piatto",
      "w.bambu.chamber": "Camera",
      "w.bambu.error": "Errore della stampante {code}",
      "w.bambu.stale": "Aggiornamento non riuscito; ultimo aggiornamento {age}",
      "w.bambu.err.network": "Impossibile raggiungere la stampante. Controlla il suo indirizzo IP e che sia accesa.",
      "w.bambu.err.tls": "Impossibile stabilire una connessione sicura con la stampante. Controlla l'indirizzo e premi di nuovo Prova nelle impostazioni.",
      "w.bambu.err.pinChanged": "Il certificato della stampante non è quello fissato. Premi di nuovo Prova nelle impostazioni.",
      "w.bambu.err.auth": "La stampante ha rifiutato il codice di accesso. Controllalo sul suo schermo.",
      "w.bambu.err.config": "Inserisci indirizzo IP, numero di serie e codice di accesso, poi premi Prova.",
      "w.bambu.err.notLocal": "Questo indirizzo non è nella tua rete locale. Inserisci l'indirizzo IP locale della stampante.",
      "w.bambu.err.other": "Connessione non riuscita. Con un firmware recente, attiva la modalità Solo LAN e la modalità sviluppatore."
    },
    "catalog": {
      "Bambu Lab printer": "Stampante Bambu Lab",
      "Bambu Lab printers on your network: progress, time left and finish time, layer and temperatures. Set them up in Settings › General › Bambu Lab printers (see docs/BAMBU.md).": "Le stampanti Bambu Lab della tua rete: avanzamento, tempo rimanente e ora di fine, strato e temperature. Configurale in Impostazioni › Generali › Stampanti Bambu Lab (vedi docs/BAMBU.md).",
      "Printer name (empty = all printers)": "Nome della stampante (vuoto = tutte)",
      "Show the file name": "Mostra il nome del file",
      "Show the temperatures": "Mostra le temperature"
    }
  }
}));
