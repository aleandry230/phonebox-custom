// Deskmate interface translations for the choice of tone of each sound (#1210). See docs/DEVELOPMENT.md for the locale checks.
// Loads after locale-zz-night.js and uses its deep merge, for the same reason (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "s.display.tone": "Tone",
      "s.display.tone.beeps": "Two beeps",
      "s.display.tone.rising": "Rising",
      "s.display.tone.falling": "Falling",
      "s.display.tone.dingdong": "Ding-dong",
      "s.display.tone.bell": "Soft bell",
      "s.display.tone.play": "Play"
    }
  },
  "it": {
    "strings": {
      "s.display.tone": "Tono",
      "s.display.tone.beeps": "Due bip",
      "s.display.tone.rising": "Ascendente",
      "s.display.tone.falling": "Discendente",
      "s.display.tone.dingdong": "Din-don",
      "s.display.tone.bell": "Campana delicata",
      "s.display.tone.play": "Riproduci"
    }
  }
}));
