# Deskmate

Pannello da scrivania per il PC Windows, su un tablet Android: orologio, musica, statistiche del PC, quote Claude, giochi, Discord e controlli al tocco, a schermo intero e a 144 Hz.

![Deskmate: la pagina Home](docs/screenshots/home.webp)

> **Basato su [PhoneBox](https://github.com/ersinkoc/phonebox)** di Ersin KOÇ, rilasciato con licenza MIT.
> Deskmate è un fork personale: la nota di copyright originale è mantenuta nel file [LICENSE](LICENSE).

Due parti:

- **Agente .NET** sul PC: icona nella tray, pagina impostazioni su `http://127.0.0.1:8765`, porta LAN `8766` (HTTPS) per il Wi-Fi.
- **App Android** sul tablet: una WebView a schermo intero che mostra le pagine. Collegamento via Wi-Fi o USB.

Pensato per un Xiaomi Pad 6 in orizzontale, ma funziona su qualsiasi tablet/telefono Android 5+.

## Schermate

Immagini di esempio con dati inventati.

| | |
|---|---|
| ![Giochi, Discord e mixer](docs/screenshots/gaming.webp)<br>Giochi in vetrina, stage Discord e mixer per applicazione | ![Statistiche PC](docs/screenshots/pcstats.webp)<br>Statistiche del PC in layout "hero" |
| ![Quote Claude e sessioni](docs/screenshots/ai.webp)<br>Quote Claude e sessioni al lavoro | ![Scorciatoie e appunti](docs/screenshots/deck.webp)<br>Scorciatoie e appunti |

## Cosa fa

- **Pagine a griglia** composte da widget (il catalogo ha **153 widgets** e **31 templates** di pagina), con layout, sfondi e opzioni per pagina.
- **Orologio** in sei stili: classico, editoriale, quadrante, poster diagonale, flip, anello.
- **Musica**: scheda lettore con colore della copertina e barra di avanzamento sottile; testi sincronizzati, volume, mixer per applicazione.
- **Statistiche PC**: CPU, GPU, RAM, dischi, rete, processi; layout "hero" con FPS tramite RTSS.
- **Claude**: pagina "hero" con le quote e widget sessioni.
- **Giochi**: layout "vetrina" con le immagini di Steam.
- **Discord**: layout "stage" fino a 6 persone.
- **Controlli**: scorciatoie, macro, mixer applicazioni a fader, OBS, appunti, note, checklist, timer, meteo.
- **Secondo schermo** (Windows): il telefono fa da monitor aggiuntivo tramite il [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver) (da installare a parte); tocco = clic, trascina = trascina, tieni premuto = clic destro. Si attiva in Impostazioni › Device › Second screen, poi si aggiunge il widget "Second screen" a una pagina.
- **Più PC**: selettore segmentato tra i computer abbinati.

## Differenze da PhoneBox

- Sequenza di apertura cinematografica, con nome del saluto personalizzabile (Impostazioni › Display).
- Supporto 144 Hz: l'app richiede la frequenza massima del pannello; rimossi i blur pesanti.
- Sfondi per pagina: gradiente animato o immagine.
- **Modifica dal tablet**: tieni premuto su un widget o su uno spazio vuoto per spostare, ridimensionare, aggiungere e rimuovere widget, cambiarne le opzioni, riordinare o nascondere le pagine.
- Nuove schede e layout: lettore multimediale, pagina quote Claude, vetrina giochi, stage Discord, hero statistiche PC.
- Automazione sim racing: all'avvio di Assetto Corsa, ACC, EVO o RIDE 5 apre SimHub e passa alla pagina Racing.
- Meteo con il modello ItaliaMeteo ARPAE.
- Secondo schermo: il telefono come monitor extra di Windows, con input touch.
- Comfort: segue il blocco del PC, luminosità automatica, schermo notturno quando il PC non è raggiungibile, interruttore Non disturbare, widget appunti.

## Requisiti

- PC Windows 10/11 x64.
- Tablet Android 5+ (consigliato 6+), Wi-Fi sulla stessa rete oppure cavo USB dati con debug USB.
- Per compilare: .NET SDK 10; per l'APK JDK 17 e Android SDK (Platform 35).
- Opzionali: SimHub (automazione racing), RTSS (FPS), OBS, Steam, Discord, Virtual Display Driver (secondo schermo).

## Build e installazione

### Agente (PC)

```powershell
dotnet publish agent\PhoneBox.Agent -c Release -f net10.0-windows10.0.19041.0 -r win-x64 --self-contained true -p:PublishSingleFile=true -o <out>
```

Avvia l'eseguibile prodotto in `<out>`.

**Nomi interni invariati:** progetto ed eseguibile si chiamano ancora `PhoneBox`, per compatibilità. I dati stanno in `%APPDATA%\PhoneBox`, l'app installata in `%LOCALAPPDATA%\PhoneBox\app`.

### App Android (tablet)

In `android/`, con JDK 17 e Android SDK installati:

```powershell
cd android
.\gradlew.bat assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

Aggiornamenti senza cavo: sul tablet attiva **Debug wireless** (Opzioni sviluppatore), poi dal PC:

```powershell
adb pair <ip-tablet>:<porta-abbinamento>     # inserisci il codice mostrato sul tablet
adb connect <ip-tablet>:<porta-debug>
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

## Primo abbinamento tablet ↔ PC

**Via USB**

1. Sul tablet: Opzioni sviluppatore › Debug USB; collega il cavo e accetta la richiesta di autorizzazione.
2. Installa l'APK (vedi sopra). L'agente apre il pannello alla connessione.

**Via Wi-Fi**

1. Installa l'APK sul tablet.
2. Apri le impostazioni (icona tray, oppure `http://127.0.0.1:8765`).
3. Generale › Wi-Fi: attiva **Lascia connettere il telefono senza cavo USB** (di default è spento), **Salva**, poi **Riavvia per applicare**.
4. Scegli **Abbina un telefono via Wi-Fi**, inquadra il QR dal tablet e conferma che il codice di controllo coincida.

Per abbinare altri PC, ripeti la procedura dal tablet: poi li scegli dal selettore dei computer.

## Configurazione

- **Impostazioni**: `http://127.0.0.1:8765` (solo locale), oppure icona nella tray. Da qui: pagine, widget, layout, sfondi, anteprima live, Display, integrazioni.
- **Dal tablet**: pressione lunga per entrare in modifica.
- **File**: `%APPDATA%\PhoneBox\config.json`.
- **Attenzione:** `config.json` contiene i token di abbinamento (e le chiavi delle integrazioni). **Non va mai committato né condiviso.** Mettilo in `.gitignore` se lavori fuori dalla cartella dati.
- Le porte: `8765` solo su loopback; `8766` HTTPS con certificato fissato e chiave di abbinamento, attiva solo se abiliti il Wi-Fi.

## Sviluppo e test

```powershell
dotnet test agent\PhoneBox.Agent.Tests
```

I test UI usano Playwright e stanno in `tools/ui-tests`. Per provare pannello ed editor con dati simulati: `python tools/demo-server.py`, poi `http://127.0.0.1:8790/panel/` o `/settings/`.

L'agente è .NET 10; l'app Android è Kotlin + WebView, con widget in JavaScript puro. Altri dettagli (ereditati da PhoneBox) in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), [docs/SETUP.md](docs/SETUP.md) e [docs/GUIDE.md](docs/GUIDE.md). Privacy e sicurezza: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

## Licenza

[MIT](LICENSE). Include il copyright di Ersin KOÇ (PhoneBox); le modifiche di Deskmate sono rilasciate con la stessa licenza.
