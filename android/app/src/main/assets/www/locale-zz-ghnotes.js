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
  "tr": {
    "strings": {
      "w.gh.notifications": "Bildirimler",
      "w.gh.reason.assign": "atandı",
      "w.gh.reason.author": "yazar",
      "w.gh.reason.comment": "yorum",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "davet",
      "w.gh.reason.manual": "abone",
      "w.gh.reason.mention": "bahsedildi",
      "w.gh.reason.teamMention": "ekipten bahsedildi",
      "w.gh.reason.review": "inceleme istendi",
      "w.gh.reason.approval": "onay istendi",
      "w.gh.reason.security": "güvenlik uyarısı",
      "w.gh.reason.stateChange": "durum değişti",
      "w.gh.reason.subscribed": "izleniyor"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Okunmamış bildirimleri listele (başlıkları, özel depolardan olanlar dahil)"
    }
  },
  "de": {
    "strings": {
      "w.gh.notifications": "Benachrichtigungen",
      "w.gh.reason.assign": "zugewiesen",
      "w.gh.reason.author": "Autor",
      "w.gh.reason.comment": "Kommentar",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "Einladung",
      "w.gh.reason.manual": "abonniert",
      "w.gh.reason.mention": "Erwähnung",
      "w.gh.reason.teamMention": "Team-Erwähnung",
      "w.gh.reason.review": "Review angefragt",
      "w.gh.reason.approval": "Freigabe angefragt",
      "w.gh.reason.security": "Sicherheitswarnung",
      "w.gh.reason.stateChange": "Statusänderung",
      "w.gh.reason.subscribed": "beobachtet"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Ungelesene Benachrichtigungen auflisten (ihre Titel, auch aus privaten Repositorys)"
    }
  },
  "fr": {
    "strings": {
      "w.gh.notifications": "Notifications",
      "w.gh.reason.assign": "assigné",
      "w.gh.reason.author": "auteur",
      "w.gh.reason.comment": "commentaire",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "invitation",
      "w.gh.reason.manual": "abonné",
      "w.gh.reason.mention": "mention",
      "w.gh.reason.teamMention": "mention d’équipe",
      "w.gh.reason.review": "revue demandée",
      "w.gh.reason.approval": "approbation demandée",
      "w.gh.reason.security": "alerte de sécurité",
      "w.gh.reason.stateChange": "changement d’état",
      "w.gh.reason.subscribed": "suivi"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Lister les notifications non lues (leurs titres, y compris depuis des dépôts privés)"
    }
  },
  "es": {
    "strings": {
      "w.gh.notifications": "Notificaciones",
      "w.gh.reason.assign": "asignado",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "comentario",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "invitación",
      "w.gh.reason.manual": "suscrito",
      "w.gh.reason.mention": "mención",
      "w.gh.reason.teamMention": "mención al equipo",
      "w.gh.reason.review": "revisión solicitada",
      "w.gh.reason.approval": "aprobación solicitada",
      "w.gh.reason.security": "alerta de seguridad",
      "w.gh.reason.stateChange": "cambio de estado",
      "w.gh.reason.subscribed": "siguiendo"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Mostrar las notificaciones sin leer (sus títulos, también de repositorios privados)"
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
  },
  "pt": {
    "strings": {
      "w.gh.notifications": "Notificações",
      "w.gh.reason.assign": "atribuído",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "comentário",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "convite",
      "w.gh.reason.manual": "subscrito",
      "w.gh.reason.mention": "menção",
      "w.gh.reason.teamMention": "menção à equipa",
      "w.gh.reason.review": "revisão pedida",
      "w.gh.reason.approval": "aprovação pedida",
      "w.gh.reason.security": "alerta de segurança",
      "w.gh.reason.stateChange": "mudança de estado",
      "w.gh.reason.subscribed": "a seguir"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Listar as notificações por ler (os títulos, também de repositórios privados)"
    }
  },
  "pt-BR": {
    "strings": {
      "w.gh.notifications": "Notificações",
      "w.gh.reason.assign": "atribuído",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "comentário",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "convite",
      "w.gh.reason.manual": "inscrito",
      "w.gh.reason.mention": "menção",
      "w.gh.reason.teamMention": "menção à equipe",
      "w.gh.reason.review": "revisão solicitada",
      "w.gh.reason.approval": "aprovação solicitada",
      "w.gh.reason.security": "alerta de segurança",
      "w.gh.reason.stateChange": "mudança de estado",
      "w.gh.reason.subscribed": "acompanhando"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Listar as notificações não lidas (os títulos, também de repositórios privados)"
    }
  },
  "ro": {
    "strings": {
      "w.gh.notifications": "Notificări",
      "w.gh.reason.assign": "atribuit",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "comentariu",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "invitație",
      "w.gh.reason.manual": "abonat",
      "w.gh.reason.mention": "mențiune",
      "w.gh.reason.teamMention": "mențiune echipă",
      "w.gh.reason.review": "revizuire cerută",
      "w.gh.reason.approval": "aprobare cerută",
      "w.gh.reason.security": "alertă de securitate",
      "w.gh.reason.stateChange": "schimbare de stare",
      "w.gh.reason.subscribed": "urmărit"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Afișează notificările necitite (titlurile, inclusiv din depozite private)"
    }
  },
  "nl": {
    "strings": {
      "w.gh.notifications": "Meldingen",
      "w.gh.reason.assign": "toegewezen",
      "w.gh.reason.author": "auteur",
      "w.gh.reason.comment": "reactie",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "uitnodiging",
      "w.gh.reason.manual": "geabonneerd",
      "w.gh.reason.mention": "vermelding",
      "w.gh.reason.teamMention": "teamvermelding",
      "w.gh.reason.review": "review gevraagd",
      "w.gh.reason.approval": "goedkeuring gevraagd",
      "w.gh.reason.security": "beveiligingswaarschuwing",
      "w.gh.reason.stateChange": "statuswijziging",
      "w.gh.reason.subscribed": "gevolgd"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Ongelezen meldingen tonen (hun titels, ook uit privérepository's)"
    }
  },
  "pl": {
    "strings": {
      "w.gh.notifications": "Powiadomienia",
      "w.gh.reason.assign": "przypisane",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "komentarz",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "zaproszenie",
      "w.gh.reason.manual": "subskrypcja",
      "w.gh.reason.mention": "wzmianka",
      "w.gh.reason.teamMention": "wzmianka zespołu",
      "w.gh.reason.review": "prośba o recenzję",
      "w.gh.reason.approval": "prośba o zatwierdzenie",
      "w.gh.reason.security": "alert bezpieczeństwa",
      "w.gh.reason.stateChange": "zmiana stanu",
      "w.gh.reason.subscribed": "obserwowane"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Pokazuj nieprzeczytane powiadomienia (ich tytuły, także z prywatnych repozytoriów)"
    }
  },
  "ru": {
    "strings": {
      "w.gh.notifications": "Уведомления",
      "w.gh.reason.assign": "назначено",
      "w.gh.reason.author": "автор",
      "w.gh.reason.comment": "комментарий",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "приглашение",
      "w.gh.reason.manual": "подписка",
      "w.gh.reason.mention": "упоминание",
      "w.gh.reason.teamMention": "упоминание команды",
      "w.gh.reason.review": "запрошено ревью",
      "w.gh.reason.approval": "запрошено одобрение",
      "w.gh.reason.security": "оповещение безопасности",
      "w.gh.reason.stateChange": "смена статуса",
      "w.gh.reason.subscribed": "отслеживается"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Показывать непрочитанные уведомления (их заголовки, в том числе из приватных репозиториев)"
    }
  },
  "el": {
    "strings": {
      "w.gh.notifications": "Ειδοποιήσεις",
      "w.gh.reason.assign": "ανατέθηκε",
      "w.gh.reason.author": "συντάκτης",
      "w.gh.reason.comment": "σχόλιο",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "πρόσκληση",
      "w.gh.reason.manual": "συνδρομή",
      "w.gh.reason.mention": "αναφορά",
      "w.gh.reason.teamMention": "αναφορά ομάδας",
      "w.gh.reason.review": "ζητήθηκε αξιολόγηση",
      "w.gh.reason.approval": "ζητήθηκε έγκριση",
      "w.gh.reason.security": "ειδοποίηση ασφαλείας",
      "w.gh.reason.stateChange": "αλλαγή κατάστασης",
      "w.gh.reason.subscribed": "παρακολούθηση"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Λίστα με τις μη αναγνωσμένες ειδοποιήσεις (οι τίτλοι τους, και από ιδιωτικά αποθετήρια)"
    }
  },
  "vi": {
    "strings": {
      "w.gh.notifications": "Thông báo",
      "w.gh.reason.assign": "được giao",
      "w.gh.reason.author": "tác giả",
      "w.gh.reason.comment": "bình luận",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "lời mời",
      "w.gh.reason.manual": "đã đăng ký",
      "w.gh.reason.mention": "nhắc đến",
      "w.gh.reason.teamMention": "nhắc đến nhóm",
      "w.gh.reason.review": "yêu cầu review",
      "w.gh.reason.approval": "yêu cầu phê duyệt",
      "w.gh.reason.security": "cảnh báo bảo mật",
      "w.gh.reason.stateChange": "đổi trạng thái",
      "w.gh.reason.subscribed": "đang theo dõi"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Liệt kê thông báo chưa đọc (tiêu đề của chúng, kể cả từ kho riêng tư)"
    }
  },
  "zh": {
    "strings": {
      "w.gh.notifications": "通知",
      "w.gh.reason.assign": "已分配",
      "w.gh.reason.author": "作者",
      "w.gh.reason.comment": "评论",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "邀请",
      "w.gh.reason.manual": "已订阅",
      "w.gh.reason.mention": "提及",
      "w.gh.reason.teamMention": "团队提及",
      "w.gh.reason.review": "请求审查",
      "w.gh.reason.approval": "请求批准",
      "w.gh.reason.security": "安全警报",
      "w.gh.reason.stateChange": "状态变更",
      "w.gh.reason.subscribed": "关注中"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "列出未读通知（显示标题，包括私有仓库的通知）"
    }
  },
  "ja": {
    "strings": {
      "w.gh.notifications": "通知",
      "w.gh.reason.assign": "アサイン",
      "w.gh.reason.author": "作成者",
      "w.gh.reason.comment": "コメント",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "招待",
      "w.gh.reason.manual": "購読",
      "w.gh.reason.mention": "メンション",
      "w.gh.reason.teamMention": "チームメンション",
      "w.gh.reason.review": "レビュー依頼",
      "w.gh.reason.approval": "承認依頼",
      "w.gh.reason.security": "セキュリティアラート",
      "w.gh.reason.stateChange": "状態の変更",
      "w.gh.reason.subscribed": "ウォッチ中"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "未読の通知を一覧表示（タイトルを含む。プライベートリポジトリのものも）"
    }
  },
  "ko": {
    "strings": {
      "w.gh.notifications": "알림",
      "w.gh.reason.assign": "할당됨",
      "w.gh.reason.author": "작성자",
      "w.gh.reason.comment": "댓글",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "초대",
      "w.gh.reason.manual": "구독",
      "w.gh.reason.mention": "멘션",
      "w.gh.reason.teamMention": "팀 멘션",
      "w.gh.reason.review": "리뷰 요청",
      "w.gh.reason.approval": "승인 요청",
      "w.gh.reason.security": "보안 경고",
      "w.gh.reason.stateChange": "상태 변경",
      "w.gh.reason.subscribed": "지켜보는 중"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "읽지 않은 알림 목록 표시(제목 포함, 비공개 저장소의 알림도)"
    }
  },
  "id": {
    "strings": {
      "w.gh.notifications": "Notifikasi",
      "w.gh.reason.assign": "ditugaskan",
      "w.gh.reason.author": "penulis",
      "w.gh.reason.comment": "komentar",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "undangan",
      "w.gh.reason.manual": "berlangganan",
      "w.gh.reason.mention": "sebutan",
      "w.gh.reason.teamMention": "sebutan tim",
      "w.gh.reason.review": "review diminta",
      "w.gh.reason.approval": "persetujuan diminta",
      "w.gh.reason.security": "peringatan keamanan",
      "w.gh.reason.stateChange": "perubahan status",
      "w.gh.reason.subscribed": "diikuti"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Tampilkan notifikasi yang belum dibaca (judulnya, termasuk dari repositori privat)"
    }
  },
  "th": {
    "strings": {
      "w.gh.notifications": "การแจ้งเตือน",
      "w.gh.reason.assign": "ได้รับมอบหมาย",
      "w.gh.reason.author": "ผู้เขียน",
      "w.gh.reason.comment": "ความคิดเห็น",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "คำเชิญ",
      "w.gh.reason.manual": "ติดตามแล้ว",
      "w.gh.reason.mention": "ถูกกล่าวถึง",
      "w.gh.reason.teamMention": "ทีมถูกกล่าวถึง",
      "w.gh.reason.review": "ขอให้รีวิว",
      "w.gh.reason.approval": "ขอการอนุมัติ",
      "w.gh.reason.security": "การแจ้งเตือนความปลอดภัย",
      "w.gh.reason.stateChange": "เปลี่ยนสถานะ",
      "w.gh.reason.subscribed": "กำลังติดตาม"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "แสดงรายการการแจ้งเตือนที่ยังไม่ได้อ่าน (ชื่อเรื่อง รวมถึงจากรีโพสิทอรีส่วนตัว)"
    }
  },
  "uk": {
    "strings": {
      "w.gh.notifications": "Сповіщення",
      "w.gh.reason.assign": "призначено",
      "w.gh.reason.author": "автор",
      "w.gh.reason.comment": "коментар",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "запрошення",
      "w.gh.reason.manual": "підписка",
      "w.gh.reason.mention": "згадка",
      "w.gh.reason.teamMention": "згадка команди",
      "w.gh.reason.review": "запит на рев’ю",
      "w.gh.reason.approval": "запит на схвалення",
      "w.gh.reason.security": "сповіщення безпеки",
      "w.gh.reason.stateChange": "зміна стану",
      "w.gh.reason.subscribed": "відстежується"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Показувати непрочитані сповіщення (їхні заголовки, зокрема з приватних репозиторіїв)"
    }
  },
  "hi": {
    "strings": {
      "w.gh.notifications": "सूचनाएँ",
      "w.gh.reason.assign": "असाइन किया गया",
      "w.gh.reason.author": "लेखक",
      "w.gh.reason.comment": "टिप्पणी",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "आमंत्रण",
      "w.gh.reason.manual": "सब्सक्राइब",
      "w.gh.reason.mention": "उल्लेख",
      "w.gh.reason.teamMention": "टीम का उल्लेख",
      "w.gh.reason.review": "रिव्यू का अनुरोध",
      "w.gh.reason.approval": "मंज़ूरी का अनुरोध",
      "w.gh.reason.security": "सुरक्षा चेतावनी",
      "w.gh.reason.stateChange": "स्थिति बदली",
      "w.gh.reason.subscribed": "देख रहे हैं"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "अपठित सूचनाओं की सूची दिखाएँ (उनके शीर्षक, निजी रिपॉज़िटरी से भी)"
    }
  },
  "cs": {
    "strings": {
      "w.gh.notifications": "Oznámení",
      "w.gh.reason.assign": "přiřazeno",
      "w.gh.reason.author": "autor",
      "w.gh.reason.comment": "komentář",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "pozvánka",
      "w.gh.reason.manual": "odebíráno",
      "w.gh.reason.mention": "zmínka",
      "w.gh.reason.teamMention": "zmínka týmu",
      "w.gh.reason.review": "žádost o revizi",
      "w.gh.reason.approval": "žádost o schválení",
      "w.gh.reason.security": "bezpečnostní upozornění",
      "w.gh.reason.stateChange": "změna stavu",
      "w.gh.reason.subscribed": "sledováno"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "Vypsat nepřečtená oznámení (jejich názvy, i ze soukromých repozitářů)"
    }
  },
  "ar": {
    "strings": {
      "w.gh.notifications": "الإشعارات",
      "w.gh.reason.assign": "مُسند",
      "w.gh.reason.author": "المؤلف",
      "w.gh.reason.comment": "تعليق",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "دعوة",
      "w.gh.reason.manual": "مشترك",
      "w.gh.reason.mention": "إشارة",
      "w.gh.reason.teamMention": "إشارة للفريق",
      "w.gh.reason.review": "طُلبت مراجعة",
      "w.gh.reason.approval": "طُلبت موافقة",
      "w.gh.reason.security": "تنبيه أمني",
      "w.gh.reason.stateChange": "تغيّر الحالة",
      "w.gh.reason.subscribed": "متابَع"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "عرض الإشعارات غير المقروءة (عناوينها، بما فيها من المستودعات الخاصة)"
    }
  },
  "zh-Hant": {
    "strings": {
      "w.gh.notifications": "通知",
      "w.gh.reason.assign": "已指派",
      "w.gh.reason.author": "作者",
      "w.gh.reason.comment": "留言",
      "w.gh.reason.ci": "CI",
      "w.gh.reason.invitation": "邀請",
      "w.gh.reason.manual": "已訂閱",
      "w.gh.reason.mention": "提及",
      "w.gh.reason.teamMention": "團隊提及",
      "w.gh.reason.review": "請求審查",
      "w.gh.reason.approval": "請求核准",
      "w.gh.reason.security": "安全性警示",
      "w.gh.reason.stateChange": "狀態變更",
      "w.gh.reason.subscribed": "關注中"
    },
    "catalog": {
      "List the unread notifications (their titles, also from private repositories)": "列出未讀通知（顯示標題，包括私有儲存庫的通知）"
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
  "tr": {
    "strings": {
      "w.gh.reviews": "İncelenecek",
      "w.gh.mine": "PR'larınız",
      "w.gh.allClear": "Her şey yolunda",
      "w.gh.setup": "Bilgisayarda GitHub'a giriş yapın",
      "w.gh.draft": "Taslak",
      "w.gh.approved": "Onaylandı",
      "w.gh.changes": "Değişiklik istendi"
    }
  },
  "de": {
    "strings": {
      "w.gh.reviews": "Zu prüfen",
      "w.gh.mine": "Deine PRs",
      "w.gh.allClear": "Alles erledigt",
      "w.gh.setup": "Am Computer bei GitHub anmelden",
      "w.gh.draft": "Entwurf",
      "w.gh.approved": "Genehmigt",
      "w.gh.changes": "Änderungen angefragt"
    }
  },
  "fr": {
    "strings": {
      "w.gh.reviews": "À relire",
      "w.gh.mine": "Vos PR",
      "w.gh.allClear": "Tout est en ordre",
      "w.gh.setup": "Connectez-vous à GitHub sur l'ordinateur",
      "w.gh.draft": "Brouillon",
      "w.gh.approved": "Approuvée",
      "w.gh.changes": "Modifications demandées"
    }
  },
  "es": {
    "strings": {
      "w.gh.reviews": "Por revisar",
      "w.gh.mine": "Tus PR",
      "w.gh.allClear": "Todo en orden",
      "w.gh.setup": "Inicia sesión en GitHub en el ordenador",
      "w.gh.draft": "Borrador",
      "w.gh.approved": "Aprobada",
      "w.gh.changes": "Cambios solicitados"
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
  },
  "pt": {
    "strings": {
      "w.gh.reviews": "Para rever",
      "w.gh.mine": "Os seus PR",
      "w.gh.allClear": "Tudo em ordem",
      "w.gh.setup": "Inicie sessão no GitHub no computador",
      "w.gh.draft": "Rascunho",
      "w.gh.approved": "Aprovado",
      "w.gh.changes": "Alterações pedidas"
    }
  },
  "pt-BR": {
    "strings": {
      "w.gh.reviews": "Para revisar",
      "w.gh.mine": "Seus PRs",
      "w.gh.allClear": "Tudo em ordem",
      "w.gh.setup": "Entre no GitHub no computador",
      "w.gh.draft": "Rascunho",
      "w.gh.approved": "Aprovado",
      "w.gh.changes": "Alterações solicitadas"
    }
  },
  "ro": {
    "strings": {
      "w.gh.reviews": "De revizuit",
      "w.gh.mine": "PR-urile tale",
      "w.gh.allClear": "Totul e în regulă",
      "w.gh.setup": "Conectează-te la GitHub pe computer",
      "w.gh.draft": "Ciornă",
      "w.gh.approved": "Aprobat",
      "w.gh.changes": "Modificări cerute"
    }
  },
  "nl": {
    "strings": {
      "w.gh.reviews": "Te beoordelen",
      "w.gh.mine": "Jouw PR's",
      "w.gh.allClear": "Alles in orde",
      "w.gh.setup": "Log op de computer in bij GitHub",
      "w.gh.draft": "Concept",
      "w.gh.approved": "Goedgekeurd",
      "w.gh.changes": "Wijzigingen gevraagd"
    }
  },
  "pl": {
    "strings": {
      "w.gh.reviews": "Do przeglądu",
      "w.gh.mine": "Twoje PR",
      "w.gh.allClear": "Wszystko w porządku",
      "w.gh.setup": "Zaloguj się do GitHuba na komputerze",
      "w.gh.draft": "Szkic",
      "w.gh.approved": "Zatwierdzony",
      "w.gh.changes": "Prośba o zmiany"
    }
  },
  "ru": {
    "strings": {
      "w.gh.reviews": "На ревью",
      "w.gh.mine": "Ваши PR",
      "w.gh.allClear": "Всё в порядке",
      "w.gh.setup": "Войдите в GitHub на компьютере",
      "w.gh.draft": "Черновик",
      "w.gh.approved": "Одобрен",
      "w.gh.changes": "Нужны изменения"
    }
  },
  "el": {
    "strings": {
      "w.gh.reviews": "Για έλεγχο",
      "w.gh.mine": "Τα PR σας",
      "w.gh.allClear": "Όλα εντάξει",
      "w.gh.setup": "Συνδεθείτε στο GitHub στον υπολογιστή",
      "w.gh.draft": "Πρόχειρο",
      "w.gh.approved": "Εγκρίθηκε",
      "w.gh.changes": "Ζητήθηκαν αλλαγές"
    }
  },
  "vi": {
    "strings": {
      "w.gh.reviews": "Cần duyệt",
      "w.gh.mine": "PR của bạn",
      "w.gh.allClear": "Mọi thứ đều ổn",
      "w.gh.setup": "Đăng nhập GitHub trên máy tính",
      "w.gh.draft": "Bản nháp",
      "w.gh.approved": "Đã duyệt",
      "w.gh.changes": "Cần sửa đổi"
    }
  },
  "zh": {
    "strings": {
      "w.gh.reviews": "待审查",
      "w.gh.mine": "你的 PR",
      "w.gh.allClear": "一切正常",
      "w.gh.setup": "在电脑上登录 GitHub",
      "w.gh.draft": "草稿",
      "w.gh.approved": "已批准",
      "w.gh.changes": "需要修改"
    }
  },
  "ja": {
    "strings": {
      "w.gh.reviews": "レビュー待ち",
      "w.gh.mine": "自分の PR",
      "w.gh.allClear": "すべて順調",
      "w.gh.setup": "パソコンで GitHub にサインイン",
      "w.gh.draft": "下書き",
      "w.gh.approved": "承認済み",
      "w.gh.changes": "変更要求"
    }
  },
  "ko": {
    "strings": {
      "w.gh.reviews": "검토 대기",
      "w.gh.mine": "내 PR",
      "w.gh.allClear": "모두 정상",
      "w.gh.setup": "컴퓨터에서 GitHub에 로그인하세요",
      "w.gh.draft": "초안",
      "w.gh.approved": "승인됨",
      "w.gh.changes": "변경 요청"
    }
  },
  "id": {
    "strings": {
      "w.gh.reviews": "Perlu ditinjau",
      "w.gh.mine": "PR Anda",
      "w.gh.allClear": "Semua beres",
      "w.gh.setup": "Masuk ke GitHub di komputer",
      "w.gh.draft": "Draf",
      "w.gh.approved": "Disetujui",
      "w.gh.changes": "Perlu perubahan"
    }
  },
  "th": {
    "strings": {
      "w.gh.reviews": "รอตรวจสอบ",
      "w.gh.mine": "PR ของคุณ",
      "w.gh.allClear": "เรียบร้อยทั้งหมด",
      "w.gh.setup": "ลงชื่อเข้าใช้ GitHub บนคอมพิวเตอร์",
      "w.gh.draft": "ฉบับร่าง",
      "w.gh.approved": "อนุมัติแล้ว",
      "w.gh.changes": "ขอให้แก้ไข"
    }
  },
  "uk": {
    "strings": {
      "w.gh.reviews": "На рев'ю",
      "w.gh.mine": "Ваші PR",
      "w.gh.allClear": "Усе гаразд",
      "w.gh.setup": "Увійдіть у GitHub на комп'ютері",
      "w.gh.draft": "Чернетка",
      "w.gh.approved": "Схвалено",
      "w.gh.changes": "Потрібні зміни"
    }
  },
  "hi": {
    "strings": {
      "w.gh.reviews": "समीक्षा हेतु",
      "w.gh.mine": "आपके PR",
      "w.gh.allClear": "सब ठीक है",
      "w.gh.setup": "कंप्यूटर पर GitHub में साइन इन करें",
      "w.gh.draft": "ड्राफ़्ट",
      "w.gh.approved": "स्वीकृत",
      "w.gh.changes": "बदलाव माँगे गए"
    }
  },
  "cs": {
    "strings": {
      "w.gh.reviews": "K revizi",
      "w.gh.mine": "Vaše PR",
      "w.gh.allClear": "Vše v pořádku",
      "w.gh.setup": "Přihlaste se na počítači do GitHubu",
      "w.gh.draft": "Koncept",
      "w.gh.approved": "Schváleno",
      "w.gh.changes": "Požadovány změny"
    }
  },
  "ar": {
    "strings": {
      "w.gh.reviews": "للمراجعة",
      "w.gh.mine": "طلبات الدمج الخاصة بك",
      "w.gh.allClear": "كل شيء على ما يرام",
      "w.gh.setup": "سجّل الدخول إلى GitHub على الكمبيوتر",
      "w.gh.draft": "مسودة",
      "w.gh.approved": "تمت الموافقة",
      "w.gh.changes": "مطلوب تعديلات"
    }
  },
  "zh-Hant": {
    "strings": {
      "w.gh.reviews": "待審查",
      "w.gh.mine": "你的 PR",
      "w.gh.allClear": "一切正常",
      "w.gh.setup": "在電腦上登入 GitHub",
      "w.gh.draft": "草稿",
      "w.gh.approved": "已核准",
      "w.gh.changes": "需要修改"
    }
  }
}));
