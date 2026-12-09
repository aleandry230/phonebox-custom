<div align="center">

# Deskmate

**Il tuo PC, su un tablet accanto alla tastiera.**

Orologio, musica, statistiche, quote AI, giochi, Discord, scorciatoie e perfino un secondo schermo,<br>
a schermo intero, a 144 Hz, sempre acceso sulla scrivania.

![Windows](https://img.shields.io/badge/PC-Windows%2010%2F11-0078D4?logo=windows&logoColor=white)
![Android](https://img.shields.io/badge/tablet-Android%205%2B-3DDC84?logo=android&logoColor=white)
![.NET](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![Widget](https://img.shields.io/badge/widget-153-ff6b9d)
![Licenza](https://img.shields.io/badge/licenza-MIT-lightgrey)

![Deskmate: la pagina Home](docs/screenshots/home.webp)

</div>

> **Basato su [PhoneBox](https://github.com/ersinkoc/phonebox)** di Ersin KOÇ, rilasciato con licenza MIT.
> Deskmate è un fork personale: la nota di copyright originale è mantenuta nel file [LICENSE](LICENSE).

## Come funziona

```
┌──────────────────────┐   Wi-Fi (HTTPS, chiave fissata)   ┌──────────────────────┐
│   PC Windows         │ ◄───────────── o USB ───────────► │   Tablet Android     │
│   Agente .NET        │                                   │   App a schermo pieno│
│   tray + impostazioni│                                   │   pagine di widget   │
└──────────────────────┘                                   └──────────────────────┘
```

- **Agente .NET** sul PC: icona nella tray, impostazioni su `http://127.0.0.1:8765`, porta LAN `8766` (HTTPS) per il Wi-Fi.
- **App Android** sul tablet: una WebView a schermo intero che mostra le pagine.

Pensato per uno Xiaomi Pad 6 in orizzontale, ma va su qualsiasi tablet o telefono Android 5+.

## Galleria

<sub>Tutte le schermate usano dati inventati.</sub>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/gaming.webp" alt="Gaming"><br><b>Gaming</b>: vetrina Steam con il gioco in corso, canale vocale Discord a palcoscenico, mixer per applicazione.</td>
<td width="50%"><img src="docs/screenshots/pcstats.webp" alt="Statistiche PC"><br><b>PC</b>: CPU, GPU, FPS e RAM in grande, memoria, dischi, temperature e potenza.</td>
</tr>
<tr>
<td><img src="docs/screenshots/ai.webp" alt="Quote AI e sessioni"><br><b>AI</b>: quote di Claude, Codex e Grok, con tutte le sessioni degli assistenti al lavoro.</td>
<td><img src="docs/screenshots/claude.webp" alt="Console Claude"><br><b>Console Claude</b>: segui una sessione di Claude Code dal tablet, passo per passo.</td>
</tr>
<tr>
<td><img src="docs/screenshots/deck.webp" alt="Deck"><br><b>Deck</b>: scorciatoie, appunti condivisi col PC e controllo della musica.</td>
<td><img src="docs/screenshots/screen.webp" alt="Secondo schermo"><br><b>Secondo schermo</b> <sup>nuovo</sup>: il tablet diventa un monitor in più, e lo usi col dito.</td>
</tr>
</table>

## Cosa fa

**Sulla scrivania**
- 🕒 **Orologio** in sei stili (classico, editoriale, quadrante, poster, flip, anello), meteo con il modello ItaliaMeteo ARPAE, agenda del giorno.
- 🎵 **Musica**: lettore con i colori della copertina, testi sincronizzati, volume e mixer per applicazione.
- 📊 **Statistiche PC**: CPU, GPU, RAM, dischi, rete, processi; FPS tramite RTSS.

**Per lavorare**
- ✳️ **Assistenti AI**: quote di Claude, Codex e Grok, sessioni in corso, console Claude Code con la conversazione dal vivo.
- ⌨️ **Deck**: scorciatoie, macro, OBS, appunti, note, checklist, timer.
- 🖥️ **Secondo schermo** (Windows): il tablet mostra il monitor del [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver) (da installare a parte). Tocco = clic, trascina = trascina, tieni premuto = clic destro. Si attiva in Impostazioni › Device › Second screen, poi si aggiunge il widget "Second screen" a una pagina. Lo schermo viene catturato solo mentre il tablet lo guarda.

**Per giocare**
- 🎮 **Giochi**: vetrina con le immagini di Steam e il tempo di gioco.
- 🎧 **Discord**: canale vocale a palcoscenico, fino a 6 persone, con muto e cuffie.
- 🏎️ **Sim racing**: all'avvio di Assetto Corsa, ACC, EVO o RIDE 5 apre SimHub e passa alla pagina Racing.

**Su misura**
- 🧩 **153 widget** e **31 modelli** di pagina, con layout, sfondi animati o immagini per pagina.
- ✋ **Modifica dal tablet**: tieni premuto per spostare, ridimensionare, aggiungere e togliere widget, riordinare o nascondere le pagine.
- 💻 **Più PC**: un selettore per passare tra i computer abbinati.
- 🌙 **Comfort**: segue il blocco del PC, luminosità automatica, schermo notturno quando il PC non risponde, Non disturbare, apertura cinematografica con il tuo nome, 144 Hz senza blur pesanti.

## Partenza rapida

1. **PC**: compila e avvia l'agente (vedi [Build](#build-e-installazione)). Compare l'icona nella tray.
2. **Tablet**: installa l'APK e collegalo via USB, oppure abbinalo via Wi-Fi con il QR (vedi [Primo abbinamento](#primo-abbinamento-tablet--pc)).
3. **Pagine**: scegli un modello da `http://127.0.0.1:8765` o tieni premuto sul tablet e aggiungi widget.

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

Le schermate del README si rigenerano con `cd tools/ui-tests && SHOTS=1 npx playwright test readme-screenshots.spec.js --workers=1` (oppure `SHOTS=home,gaming` per alcune sole).

L'agente è .NET 10; l'app Android è Kotlin + WebView, con widget in JavaScript puro. Altri dettagli (ereditati da PhoneBox) in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), [docs/SETUP.md](docs/SETUP.md) e [docs/GUIDE.md](docs/GUIDE.md). Privacy e sicurezza: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

## Licenza

[MIT](LICENSE). Include il copyright di Ersin KOÇ (PhoneBox); le modifiche di Deskmate sono rilasciate con la stessa licenza.
