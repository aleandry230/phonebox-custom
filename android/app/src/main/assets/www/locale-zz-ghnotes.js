// Deskmate interface translations for the GitHub widget's notification list. See docs/DEVELOPMENT.md for the locale checks.
// Merged deeply into the other packs: a plain top-level assign would replace whole language entries, and this file
// loads last among the locale-*.js files.
function pbGhNotesMerge(prev, extra) {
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
window.PhoneBoxLocaleData = Object.assign(pbGhNotesMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "w.gh.notifications": "Notifications",
      "w.gh.reason.assign": "assigned",
      "w.gh.reason.author": "author",
      "w.gh.reason.comment": "comment",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "invitation",
      "w.gh.reason.manual": "subscribed",
      "w.gh.reason.mention": "mention",
      "w.gh.reason.teamMention": "team mention",
      "w.gh.reason.review": "review requested",
      "w.gh.reason.approval": "approval requested",
      "w.gh.reason.security": "security alert",
      "w.gh.reason.stateChange": "state change",
      "w.gh.reason.subscribed": "watching"
    }
  },
  "it": {
    "strings": {
      "w.gh.notifications": "Notifiche",
      "w.gh.reason.assign": "assegnato",
      "w.gh.reason.author": "autore",
      "w.gh.reason.comment": "commento",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "invito",
      "w.gh.reason.manual": "iscritto",
      "w.gh.reason.mention": "menzione",
      "w.gh.reason.teamMention": "menzione del team",
      "w.gh.reason.review": "revisione richiesta",
      "w.gh.reason.approval": "approvazione richiesta",
      "w.gh.reason.security": "avviso di sicurezza",
      "w.gh.reason.stateChange": "cambio di stato",
      "w.gh.reason.subscribed": "seguito"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Elenca le notifiche non lette (i titoli, anche da repository privati)"
    }
  }
}));

// custom: github widgets. The redesigned GitHub card's counts, states and hints (widgets/basic.js W.github).
window.PhoneBoxLocaleData = Object.assign(pbGhNotesMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "w.gh.reviews": "To review",
      "w.gh.mine": "Your PRs",
      "w.gh.allClear": "All clear",
      "w.gh.setup": "Sign in to GitHub on the computer",
      "w.gh.draft": "Draft",
      "w.gh.approved": "Approved",
      "w.gh.changes": "Changes requested"
    }
  },
  "it": {
    "strings": {
      "w.gh.reviews": "Da revisionare",
      "w.gh.mine": "Le tue PR",
      "w.gh.allClear": "Tutto in ordine",
      "w.gh.setup": "Accedi a GitHub sul computer",
      "w.gh.draft": "Bozza",
      "w.gh.approved": "Approvata",
      "w.gh.changes": "Modifiche richieste"
    }
  }
}));
