// Deskmate interface translations for Settings › Phone connection › Wi-Fi ADB (#1213). See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-night.js and uses its deep merge (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.conn.wifiAdb": "Wi-Fi ADB",
      "s.conn.wifiAdbHint": "Android 11 or later, on the same network as this computer: open Developer options › Wireless debugging and tap “Pair device with pairing code”. Enter the IP address, port and code it shows, then connect with the IP address and port on the Wireless debugging screen itself (another port). A connected phone is an ADB device like one on USB: choose it under “Phone to use”, and Updates installs the app over Wi-Fi.",
      "s.conn.wifiPairAddress": "Pairing IP address and port",
      "s.conn.wifiPairCode": "Pairing code",
      "s.conn.wifiPair": "Pair",
      "s.conn.wifiAddress": "Connection IP address and port",
      "s.conn.wifiConnect": "Connect",
      "s.conn.wifiWorking": "Waiting for ADB…",
      "s.conn.wifiPaired": "Paired. If the phone does not appear under “Phone to use”, connect with the address on the main Wireless debugging screen.",
      "s.conn.wifiConnected": "Connected. Choose it under “Phone to use”: a phone on Wi-Fi is used only when it is chosen there by its exact name.",
      "s.conn.wifiErr.address": "Enter the IP address and port shown on the phone, such as 192.168.1.20:37000.",
      "s.conn.wifiErr.code": "Enter the six-digit pairing code shown on the phone.",
      "s.conn.wifiErr.adb": "ADB is unavailable. Check the path to adb above.",
      "s.conn.wifiErr.busy": "Another Wi-Fi ADB request is still running.",
      "s.conn.wifiErr.wrongCode": "Wrong code, or the pairing dialog was closed. Open a new code on the phone and try again.",
      "s.conn.wifiErr.unreachable": "The phone did not answer at that address. Check the IP address, the port and the network.",
      "s.conn.wifiErr.notPaired": "The phone refused the connection. Pair this computer first.",
      "s.conn.wifiErr.pairFailed": "Pairing failed. Open a new pairing code on the phone and check the pairing port.",
      "s.conn.wifiErr.connectFailed": "Connection failed. Check the address and port on the main Wireless debugging screen."
    }
  },
  "it": {
    "strings": {
      "s.conn.wifiAdb": "ADB via Wi-Fi",
      "s.conn.wifiAdbHint": "Android 11 o successivo, sulla stessa rete di questo computer: apri Opzioni sviluppatore › Debug wireless e tocca «Accoppia dispositivo con codice di accoppiamento». Inserisci l'indirizzo IP, la porta e il codice mostrati, poi connettiti con l'indirizzo IP e la porta della schermata Debug wireless stessa (un'altra porta). Un telefono connesso è un dispositivo ADB come uno via USB: sceglilo in «Telefono da usare» e Aggiornamenti installa l'app via Wi-Fi.",
      "s.conn.wifiPairAddress": "Indirizzo IP e porta di accoppiamento",
      "s.conn.wifiPairCode": "Codice di accoppiamento",
      "s.conn.wifiPair": "Accoppia",
      "s.conn.wifiAddress": "Indirizzo IP e porta di connessione",
      "s.conn.wifiConnect": "Connetti",
      "s.conn.wifiWorking": "In attesa di ADB…",
      "s.conn.wifiPaired": "Accoppiato. Se il telefono non compare in «Telefono da usare», connettiti con l'indirizzo della schermata principale di Debug wireless.",
      "s.conn.wifiConnected": "Connesso. Sceglilo in «Telefono da usare»: un telefono via Wi-Fi viene usato solo se è scelto lì con il suo nome esatto.",
      "s.conn.wifiErr.address": "Inserisci l'indirizzo IP e la porta mostrati sul telefono, ad esempio 192.168.1.20:37000.",
      "s.conn.wifiErr.code": "Inserisci il codice di accoppiamento di sei cifre mostrato sul telefono.",
      "s.conn.wifiErr.adb": "ADB non è disponibile. Controlla il percorso di adb qui sopra.",
      "s.conn.wifiErr.busy": "Un'altra richiesta ADB via Wi-Fi è ancora in corso.",
      "s.conn.wifiErr.wrongCode": "Codice errato, oppure la finestra di accoppiamento è stata chiusa. Apri un nuovo codice sul telefono e riprova.",
      "s.conn.wifiErr.unreachable": "Il telefono non ha risposto a quell'indirizzo. Controlla l'indirizzo IP, la porta e la rete.",
      "s.conn.wifiErr.notPaired": "Il telefono ha rifiutato la connessione. Accoppia prima questo computer.",
      "s.conn.wifiErr.pairFailed": "Accoppiamento non riuscito. Apri un nuovo codice di accoppiamento sul telefono e controlla la porta di accoppiamento.",
      "s.conn.wifiErr.connectFailed": "Connessione non riuscita. Controlla l'indirizzo e la porta nella schermata principale di Debug wireless."
    }
  }
}));
