// Deskmate interface translations for the night screen's flashlight (#369). See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-night.js and uses its deep merge, for the same reason (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.night.torch": "Flashlight on the night screen",
      "s.night.torch.off": "Off",
      "s.night.torch.flash": "Phone flash (white screen if it has none)",
      "s.night.torch.screen": "White screen",
      "s.night.torchMin": "Turn it off after (minutes)",
      "panel.torch": "Flashlight",
      "panel.torchOff": "Tap to turn off the flashlight"
    }
  },
  "it": {
    "strings": {
      "s.night.torch": "Torcia sulla schermata notturna",
      "s.night.torch.off": "Disattivata",
      "s.night.torch.flash": "Flash del telefono (schermo bianco se non c’è)",
      "s.night.torch.screen": "Schermo bianco",
      "s.night.torchMin": "Spegnila dopo (minuti)",
      "panel.torch": "Torcia",
      "panel.torchOff": "Tocca per spegnere la torcia"
    }
  }
}));
