import type { Locale } from "./messages";

/**
 * The game's own words, in one place.
 *
 * The API sends a law's name and description and a one-line sentence for every world event, all in English. Nothing here
 * invents a fact: a law is keyed by the code the API sends (and by its exact English label as a fallback), and an event
 * sentence is matched against a pattern whose captures are the proper nouns, which are carried through untouched. A
 * sentence that matches no pattern, or a law with no entry, is returned exactly as the API sent it — never empty.
 */

interface LawText { en: string; name: string; desc: string }

/** Every law the catalogue can offer, by its code. The English label is kept so a sentence naming the law can resolve. */
const LAW: Record<string, LawText> = {
  change_income_tax: { en: "Change income tax", name: "تغيير ضريبة الدخل", desc: "تحدد الضريبة المأخوذة من الأجور المدفوعة في الأقاليم التي تسيطر عليها هذه الدولة." },
  change_market_tax: { en: "Change market tax", name: "تغيير ضريبة السوق", desc: "تحدد الضريبة المأخوذة من مبيعات السوق داخل هذه الدولة." },
  change_self_work_tax: { en: "Change self-work tax", name: "تغيير ضريبة العمل الذاتي", desc: "تحدد نسبة الضريبة المسجلة على العمل الذاتي." },
  change_agent_tax: { en: "Change agent tax", name: "تغيير ضريبة الوكلاء", desc: "تحدد حصة أجور الوكلاء المدفوعة في هذه الدولة التي تذهب إلى الخزينة." },
  change_production_tax: { en: "Change production tax", name: "تغيير ضريبة الإنتاج", desc: "حصة مما تنتجه شركات هذه الدولة وتذهب إلى الخزينة كبضائع. الكسور تُرحّل، فتُؤخذ وحدة واحدة عندما تكتمل الحصة وحدةً كاملة." },
  declare_war: { en: "Declare war", name: "إعلان الحرب", desc: "تفتح حالة حرب تسمح بمهاجمة أقاليم الطرف الآخر." },
  propose_peace: { en: "Propose peace", name: "اقتراح السلام", desc: "يعرض السلام، ويجب أن تقبله الحكومة الأخرى، وتتبع ذلك فترة لا اعتداء." },
  define_enemy_country: { en: "Declare rival", name: "إعلان عدو لدود", desc: "يحدث مواطنو الدولة ضررًا إضافيًا ضد العدو اللدود، وله كلفة يومية." },
  remove_enemy_country: { en: "Remove rival", name: "إزالة العدو اللدود", desc: "ينهي عداء العدو اللدود: لا ضرر إضافي ضده ولا كلفة يومية." },
  defensive_pact: { en: "Defensive pact", name: "ميثاق دفاع مشترك", desc: "يعرض ميثاق دفاع متبادل، ويحتاج إلى قبول الحكومة الأخرى." },
  end_defensive_pact: { en: "End defensive pact", name: "إنهاء ميثاق الدفاع", desc: "ينسحب من ميثاق قائم." },
  request_protection: { en: "Become a protectorate", name: "طلب الحماية من دولة", desc: "يطلب من دولة أكبر أن تحمي هذه الدولة 30 يومًا. يحصل مواطنوها على مكافأة أرض الوطن عند الدفاع عن أرضك، وتتلقى خزينتها عُشر إيراداتك الضريبية. ويحتاج إلى قبول الحكومة الأخرى." },
  end_protectorate: { en: "End protectorate", name: "إنهاء الحماية", desc: "ينهي الحماية مع الدولة المذكورة بعد إشعار مدته 24 ساعة." },
  non_aggression_pact: { en: "Non-aggression pact", name: "ميثاق عدم اعتداء", desc: "يعرض تعهدًا بألا تعلن أي من الدولتين الحرب على الأخرى، ويحتاج إلى قبول الحكومة الأخرى." },
  end_non_aggression_pact: { en: "End non-aggression pact", name: "إنهاء ميثاق عدم الاعتداء", desc: "ينهي ميثاق عدم الاعتداء بعد إشعار مدته 24 ساعة." },
  create_alliance: { en: "Found alliance", name: "تأسيس تحالف", desc: "ينشئ تحالفًا متعدد الأطراف تقوده هذه الدولة، وله كلفة يومية." },
  request_join_alliance: { en: "Request to join alliance", name: "طلب الانضمام إلى تحالف", desc: "يتقدم بطلب إلى تحالف، ويصوّت أعضاؤه على القبول." },
  accept_alliance_invite: { en: "Accept alliance invitation", name: "قبول دعوة تحالف", desc: "ينضم إلى التحالف الذي دعا هذه الدولة. التحالف صوّت بالفعل، فتنضم الدولة بمجرد إقرار القانون." },
  withdraw_alliance_request: { en: "Withdraw alliance request", name: "سحب طلب الانضمام", desc: "يسحب طلب الدولة المعلّق للانضمام إلى تحالف وينهي تصويت القبول." },
  leave_alliance: { en: "Leave alliance", name: "مغادرة تحالف", desc: "يغادر التحالف الحالي، وتُطبق مهلة قبل العودة." },
  alliance_rename: { en: "Rename alliance", name: "تغيير اسم التحالف", desc: "يعطي التحالف اسمًا جديدًا (من 3 إلى 40 حرفًا أو رقمًا أو مسافة أو نقطة أو شرطة). ويجب ألا يكون الاسم مستخدمًا." },
  set_color_scheme: { en: "Set map colour", name: "تحديد لون الخريطة", desc: "يغيّر لون الدولة على الخريطة." },
  send_money_to_country: { en: "Send treasury funds", name: "إرسال أموال من الخزينة", desc: "يحوّل أموالًا من الخزينة إلى دولة أخرى، وتُطبق رسوم ورق حسب العلاقة." },
  transfer_region: { en: "Transfer region", name: "نقل إقليم", desc: "يتنازل عن إقليم تحت السيطرة لدولة أخرى." },
  set_specialization: { en: "Set specialization", name: "تحديد التخصص", desc: "يختار المورد الذي تنتجه شركات هذه الدولة بميزة إضافية." },
  set_citizenship_fee: { en: "Set citizenship fee", name: "تحديد رسوم الجنسية", desc: "مبلغ الذهب الذي يدفعه اللاعب ليصبح مواطنًا (من 0 إلى 1,000). يُحجز أثناء انتظار الطلب ويُدفع إلى الخزينة عند القبول، ويُرد إذا رُفض الطلب أو أُلغي." },
  set_immigration_pitch: { en: "Set immigration pitch", name: "تحديد نص دعوة المهاجرين", desc: "رسالة قصيرة تظهر لهذه الدولة في لوحة الهجرة لدعوة مواطنين جدد." },
  set_discord_link: { en: "Set Discord server", name: "تحديد سيرفر ديسكورد", desc: "يحدد دعوة ديسكورد الخاصة بالدولة والتي تظهر في صفحتها. اترك الرابط فارغًا لإزالتها." },
  change_import_tax: { en: "Change import tax", name: "تغيير ضريبة الاستيراد", desc: "ضريبة يدفعها مشترو هذه الدولة على مشترياتهم من السوق العالمي من الخارج." },
  change_export_tax: { en: "Change export tax", name: "تغيير ضريبة التصدير", desc: "ضريبة يدفعها بائعو هذه الدولة على مبيعاتهم في السوق العالمي إلى مشترين في الخارج." },
  embargo_country: { en: "Embargo a country", name: "فرض حظر على دولة", desc: "يوقف التجارة في السوق العالمي مع الدولة المستهدفة في الاتجاهين لمدة 7 أيام." },
  lift_embargo: { en: "Lift embargo", name: "رفع الحظر", desc: "ينهي حظرًا فرضته هذه الدولة." },
  impeach_president: { en: "Impeach president", name: "عزل الرئيس", desc: "يعزل الرئيس ويتولى نائبه المنصب. الكونغرس وحده يصوّت." },
  alliance_admit: { en: "Admit country", name: "قبول دولة", desc: "يقبل دولة متقدمة بطلب." },
  alliance_invite: { en: "Invite country", name: "دعوة دولة", desc: "يدعو دولة للانضمام، ثم تقبل حكومتها بقانون، دون حاجة إلى تصويت ثانٍ في التحالف." },
  alliance_expel: { en: "Expel member", name: "طرد عضو", desc: "يزيل دولة عضوًا." },
  alliance_change_leader: { en: "Change leader", name: "تغيير القائد", desc: "ينقل قيادة التحالف." },
  alliance_set_color: { en: "Set alliance colour", name: "تحديد لون التحالف", desc: "يغيّر اللون المستخدم في طبقة التحالفات على الخريطة." },
  alliance_disband: { en: "Disband alliance", name: "حلّ التحالف", desc: "يحل التحالف." },
};

const LAW_BY_EN = new Map(Object.values(LAW).map((l) => [l.en, l] as const));

/**
 * A law's name in the page's language: by code first, then by the exact English label, else the API's own words.
 * The API sends English, so an English page keeps the API's own wording and only an Arabic page uses the glossary.
 */
export function lawName(code: string | null | undefined, english: string | null | undefined, locale: Locale = "ar"): string | null {
  const hit = (code && LAW[code]) || (english && LAW_BY_EN.get(english)) || null;
  if (!hit) return english ?? null;
  return locale === "ar" ? hit.name : hit.en;
}

/** A law's description, resolved the same way; the glossary holds Arabic only, so English keeps the API's text. */
export function lawDesc(code: string | null | undefined, english: string | null | undefined, locale: Locale = "ar"): string | null {
  const hit = (code && LAW[code]) || (english && LAW_BY_EN.get(english)) || null;
  if (!hit) return english ?? null;
  return locale === "ar" ? hit.desc : english ?? null;
}

/** The election kinds the game names in a sentence. */
const ELECTION_KIND: Record<string, string> = {
  congress: "الكونغرس",
  presidential: "الرئاسة",
  party_council: "مجلس الحزب",
};

/**
 * The raw codes the API sends instead of a sentence, for events between two countries ("A and B: code").
 * {a} and {b} are the two names exactly as the API spells them. A code with no entry keeps the English sentence,
 * so a code the game adds later never renders empty.
 *
 * The first seven were read off the live feed (600 events, 8 distinct codes). The two after them are the same
 * family and are here so a first sighting of them is not left in English; they have not been seen yet.
 */
const CODE_PAIR: Record<string, string> = {
  "embassy.opened": "سفارة مفتوحة بين {a} و{b}",
  "embassy.requested": "طلب سفارة بين {a} و{b}",
  "embassy.closed": "أُغلقت السفارة بين {a} و{b}",
  "embassy.declined": "رُفض طلب سفارة بين {a} و{b}",
  "protectorate.started": "بدأت وصاية بين {a} و{b}",
  "protectorate.ending": "وصاية {a} على {b} على وشك الانتهاء",
  "protectorate.ended": "انتهت وصاية {a} على {b}",
  // Not seen on the feed yet, same shape and family as the two above.
  "protectorate.declined": "رُفض طلب وصاية بين {a} و{b}",
  "protectorate.cancelled": "أُلغيت وصاية {a} على {b}",
};

/** The same thing for an event that names one country ("A: code"). */
const CODE_ONE: Record<string, string> = {
  "alliance.invited": "دُعي {a} إلى تحالف",
  // Not seen on the feed yet.
  "alliance.renamed": "غيّر تحالف {a} اسمه",
  "alliance.dissolved": "حُلّ تحالف {a}",
};

/**
 * One pattern per event shape the API writes. The captures are the proper nouns, carried through exactly as the API
 * spells them; everything around them is ours. A sentence that matches none of these is left in English.
 */
const PATTERNS: { re: RegExp; ar: (g: string[]) => string }[] = [
  // "Egypt and Spain: embassy.opened" - a code we do not know renders empty, so the English is kept
  { re: /^(.+?) and (.+?): (\w+\.\w+)$/i, ar: (g) => (CODE_PAIR[(g[2] ?? "").toLowerCase()] ?? "").replace("{a}", g[0] ?? "").replace("{b}", g[1] ?? "") },
  // "An alliance enacted: Expel member" - the actor is a body, not a country
  { re: /^An alliance enacted: (.+)$/, ar: (g) => `سنّ تحالف: ${lawName(null, g[0]) ?? g[0]}` },
  // "Qatar: alliance.invited" and any other one-country code, translated or left as the API wrote it
  { re: /^(.+?): (\w+\.\w+)$/i, ar: (g) => (CODE_ONE[(g[1] ?? "").toLowerCase()] ?? "").replace("{a}", g[0] ?? "") },
  // "Kosovo was expelled from an alliance" - a label shape, because a sentence would have to guess the country's gender
  { re: /^(.+?) was expelled from an alliance$/, ar: (g) => `${g[0]}: طُرد من تحالف` },
  // "Ukraine lifted its embargo on Indonesia"
  { re: /^(.+?) lifted its embargo on (.+)$/, ar: (g) => `رفع ${g[0]} الحظر عن ${g[1]}` },
  // "Turkiye made peace with Armenia"
  { re: /^(.+?) made peace with (.+)$/, ar: (g) => `عقد ${g[0]} صلحًا مع ${g[1]}` },
  // "South Sudan ended its defensive pact with Afghanistan"
  { re: /^(.+?) ended its defensive pact with (.+)$/, ar: (g) => `أنهى ${g[0]} ميثاق الدفاع المشترك مع ${g[1]}` },
  // "Japan restored its alliance"
  { re: /^(.+?) restored its alliance$/, ar: (g) => `استعاد ${g[0]} تحالفه` },
  // "Cape Verde conquered Southeastern Mauritania from Algeria"
  { re: /^(.+?) conquered (.+?) from (.+)$/, ar: (g) => `استولى ${g[0]} على ${g[1]} من ${g[2]}` },
  // "South Sudan received by treaty Upper Nile from Sudan"
  { re: /^(.+?) received by treaty (.+?) from (.+)$/, ar: (g) => `آل ${g[1]} إلى ${g[0]} بمعاهدة من ${g[2]}` },
  // "Battle for Kayes ended, Senegal against Algeria: the attacker won (2-0)"
  {
    re: /^Battle for (.+?) ended, (.+?) against (.+?): the (attacker|defender) (won|held) \((\d+)-(\d+)\)$/,
    ar: (g) => `انتهت معركة ${g[0]}: ${g[1]} ضد ${g[2]} — ${g[3] === "attacker" ? "فاز المهاجم" : "صمد المدافع"} (${g[5]}-${g[6]})`,
  },
  // "Liberia declared war on Algeria"
  { re: /^(.+?) declared war on (.+)$/, ar: (g) => `أعلن ${g[0]} الحرب على ${g[1]}` },
  // "Cape Verde signed a defensive pact with Brazil"
  { re: /^(.+?) signed a defensive pact with (.+)$/, ar: (g) => `وقّع ${g[0]} ميثاق دفاع مشترك مع ${g[1]}` },
  // "Egypt renewed its defensive pact with Oman"
  { re: /^(.+?) renewed its defensive pact with (.+)$/, ar: (g) => `جدّد ${g[0]} ميثاق الدفاع المشترك مع ${g[1]}` },
  // "Senegal joined an alliance"
  { re: /^(.+?) joined an alliance$/, ar: (g) => `${g[0]} انضم إلى تحالف` },
  // "Senegal asked to join an alliance"
  { re: /^(.+?) asked to join an alliance$/, ar: (g) => `${g[0]} طلب الانضمام إلى تحالف` },
  // "United Kingdom named as sworn enemy Egypt"
  { re: /^(.+?) named as sworn enemy (.+)$/, ar: (g) => `أعلن ${g[0]} ${g[1]} عدوًا لدودًا` },
  // "Egypt placed an embargo on United Kingdom"
  { re: /^(.+?) placed an embargo on (.+)$/, ar: (g) => `فرض ${g[0]} حظرًا على ${g[1]}` },
  // "Madagascar sent treasury money to Egypt"
  { re: /^(.+?) sent treasury money to (.+)$/, ar: (g) => `أرسل ${g[0]} أموالًا من الخزينة إلى ${g[1]}` },
  // "Congress election in Egypt closed"
  { re: /^(\w+) election in (.+?) closed$/, ar: (g) => `أُغلقت انتخابات ${ELECTION_KIND[(g[0] ?? "").toLowerCase()] ?? g[0]} في ${g[1]}` },
  // "Senegal enacted: Accept alliance invitation" — the law's own name, from the catalogue above
  { re: /^(.+?) enacted: (.+)$/, ar: (g) => `${g[0]} سنّ: ${lawName(null, g[1]) ?? g[1]}` },

  // ---- Shapes read off a 600-event scan of the live feed, ordered by how often they appeared. ----

  // 31 events. The tail is kept whole, so a country whose name has "and" in it (Trinidad and Tobago) stays intact.
  { re: /^(.+?) paused its defensive pact with (.+)$/, ar: (g) => `علّق ${g[0]} ميثاق الدفاع المشترك مع ${g[1]}` },
  // 9 events. The named-kind form ("Congress election in Egypt closed") is matched above this one.
  { re: /^Election in (.+?) closed$/, ar: (g) => `أُغلقت الانتخابات في ${g[0]}` },
  // 7 events.
  { re: /^(.+?) had its alliance suspended$/, ar: (g) => `عُلّق تحالف ${g[0]}` },
  // 5 events.
  { re: /^(.+?) liberated (.+?) from (.+)$/, ar: (g) => `حرّر ${g[0]} ${g[1]} من ${g[2]}` },
  // 5 events: a region taken back, so the sentence says whose region it is and that it was resistance.
  {
    re: /^Resistance battle for (.+?) ended, (.+?) against (.+?): the (attacker|defender) (won|held) \((\d+)-(\d+)\)$/,
    ar: (g) => `انتهت معركة مقاومة ${g[0]}: ${g[1]} ضد ${g[2]} — ${g[3] === "attacker" ? "فاز المهاجم" : "صمد المدافع"} (${g[5]}-${g[6]})`,
  },
  // 4 events.
  { re: /^(.+?) paused its sworn-enemy bonus against (.+)$/, ar: (g) => `علّق ${g[0]} مكافأة العدو اللدود ضد ${g[1]}` },
  // 6 events (3 + 3).
  {
    re: /^Tournament match ended, (.+?) against (.+?): the (attacker|defender) (won|held) \((\d+)-(\d+)\)$/,
    ar: (g) => `انتهت مباراة البطولة: ${g[0]} ضد ${g[1]} — ${g[2] === "attacker" ? "فاز المهاجم" : "صمد المدافع"} (${g[4]}-${g[5]})`,
  },
  // 3 events.
  { re: /^(.+?) no longer names as enemy (.+)$/, ar: (g) => `لم يعد ${g[0]} يعتبر ${g[1]} عدوًا` },
  // 3 events.
  { re: /^(.+?) closed its request to join an alliance$/, ar: (g) => `أغلق ${g[0]} طلبه للانضمام إلى تحالف` },
  // 1 event. The tournament's own name is kept as the API wrote it.
  { re: /^(.+?) finished, won by (.+)$/, ar: (g) => `انتهت ${g[0]}، وفاز بها ${g[1]}` },
  // 1 event.
  { re: /^(.+?) renewed its sworn-enemy bonus against (.+)$/, ar: (g) => `جدّد ${g[0]} مكافأة العدو اللدود ضد ${g[1]}` },
];

/** A world event in the page's language, or null when the sentence is one we do not have a pattern for. */
export function eventText(summary: string, locale: Locale): string | null {
  if (locale !== "ar") return null;
  const text = summary.trim();
  if (!text) return null;
  for (const p of PATTERNS) {
    const m = p.re.exec(text);
    if (!m) continue;
    const out = p.ar(m.slice(1));
    // An embassy code we do not know renders empty, so the English sentence is kept instead.
    if (out) return out;
  }
  return null;
}
