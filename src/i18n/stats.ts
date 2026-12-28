import type { Locale } from "./messages";

/**
 * Strings for the statistics and diplomacy pages, kept in their own module so those
 * pages can be added without touching the shared message tree on every change.
 * English is the source of truth; Arabic must provide the same keys.
 */
export const statsEn = {
  compare: {
    title: "Compare countries",
    intro: "Two or three countries side by side: people, land, damage, treasury, taxes, party bonuses and diplomacy. Every figure comes from the same daily snapshot.",
    a: "First country", b: "Second country", c: "Third country (optional)", compare: "Compare", metric: "Metric", best: "Best",
    pickTwo: "Pick at least two different countries.", none: "None", loading: "The country snapshot has not been published yet. It is collected once a day, out of band, so no page has to call the game API.",
    citizens: "Citizens (active / total)", regions: "Regions controlled", core: "Core regions held", development: "Development", share: "of world",
    damage: "Damage (all time)", perCitizen: "Damage per citizen", treasury: "Treasury", revenueToday: "Tax revenue today",
    incomeTax: "Income tax", marketTax: "Market tax", bonuses: "Party bonuses", specialty: "Specialty", alliance: "Alliance", enemy: "Sworn enemy",
    pacts: "Defensive pacts (active / all)", truces: "Truces", wars: "Active wars", protects: "Protectorates", unrest: "Unrest",
    snapshot: "Snapshot collected",
  },
  damageRank: {
    title: "Damage per citizen",
    intro: "Countries ranked by the damage each citizen has dealt, not by the raw total, so a small nation that fights hard is not buried under the big ones.",
    perCitizen: "Damage per citizen", total: "Damage (all time)", citizens: "Citizens", active: "Active", damage: "Damage",
    rank: "Rank", country: "Country", minCitizens: "Minimum citizens", sortBy: "Rank by", search: "Search countries",
    byPerCitizen: "Per citizen", byTotal: "Total damage", none: "No country matches these filters.",
    counted: "Countries counted", worldDamage: "Damage in this list", leader: "Highest per citizen",
    note: "Only countries that have dealt damage are ranked. Citizens is the country's population, active citizens the ones that played today.",
    snapshot: "Snapshot collected",
  },
  record: {
    title: "30-day record",
    intro: "What the country did in the last thirty complete days: damage its citizens dealt, damage it took in battles, and how many battles it won or lost.",
    dealt: "Damage dealt", taken: "Damage taken", wins: "Battles won", losses: "Battles lost", battles: "Battles fought",
    perDay: "Damage dealt per day", mostDamaged: "Countries that took the most damage", mostDamageDealt: "Countries that dealt the most damage",
    window: "Window", none: "No record for this country in the window.", pickCountry: "Country", view: "View",
    note: "Damage dealt counts the country's citizens, wherever they fought. Damage taken is what the opposing side dealt in battles the country fought. Days are the game's UTC days, and the window ends yesterday.",
    snapshot: "Snapshot collected", loading: "The 30-day record has not been published yet. It is collected once a day, out of band.",
  },
  diplomacy: {
    title: "Diplomacy map",
    intro: "Every relation a country has, not only formal alliances: defensive pacts, truces, war declarations, a sworn enemy and protectorates. Pick a country to see all of its relations in one place.",
    pick: "Country", show: "Show", legend: "Legend", none: "No relations.",
    alliance: "Alliance", pact: "Defensive pact", pactSuspended: "Pact suspended", truce: "Truce", war: "War", enemy: "Sworn enemy", protectorate: "Protectorate", embassy: "Embassy",
    relations: "Relations", partners: "Partners", counts: "This country has", viewAll: "All countries", viewFocus: "One country",
    allWars: "Active wars", allAlliances: "Alliances", noAllies: "Not in an alliance", suspended: "suspended",
    note: "A pact links two countries that defend each other; a suspended pact still exists but is not in force. A truce is a non-aggression law. A sworn enemy is set by law and carries a damage bonus against that country. Wars are declared wars that have not ended.",
    snapshot: "Snapshot collected", loading: "The diplomacy snapshot has not been published yet.",
  },
  marketSpread: {
    title: "Market spread",
    intro: "For every item: the cheapest price you can buy at, the best price you can sell to, and what sits between them.",
    gap: "Each country has its own local market in the API, but every one of them is empty right now: no asks, no bids, no price history. The global gold market is the only one with orders, so this page reads it.",
    item: "Item", buyAt: "Cheapest buy", sellAt: "Best sell", spread: "Spread", spreadPercent: "Spread %", volume: "24h volume",
    high: "24h high", low: "24h low", depth: "Orders at the best prices", specialty: "Produced cheaply in",
    withAsks: "Items on sale", withBids: "Items with buyers", volumeTotal: "24h volume (gold)", none: "No item matches.",
    note: "Prices are gold per unit, from the global market. Spread is the gap between the cheapest ask and the best bid; a negative spread means nobody is buying above the cheapest seller.",
    snapshot: "Snapshot collected", loading: "The market snapshot has not been published yet.",
    search: "Search items",
  },
};

export const statsAr: typeof statsEn = {
  compare: {
    title: "مقارنة الدول",
    intro: "دولتين أو تلاتة جنب بعض: السكان والأرض والضرر والخزينة والضرائب وبونصات الحزب والعلاقات. كل رقم من نفس السنابشوت اليومي.",
    a: "الدولة الأولى", b: "الدولة الثانية", c: "الدولة التالتة (اختياري)", compare: "قارن", metric: "البند", best: "الأفضل",
    pickTwo: "اختار دولتين مختلفتين على الأقل.", none: "لا شيء", loading: "السنابشوت لسه ما اتنشرش. بيتجمع مرة في اليوم بره دورة الطلب، عشان مفيش صفحة تحتاج تنادي واجهة اللعبة.",
    citizens: "المواطنون (نشط / إجمالي)", regions: "المناطق تحت السيطرة", core: "المناطق الأساسية المحتفظ بها", development: "التطور", share: "من تطور العالم",
    damage: "الضرر (كل الوقت)", perCitizen: "الضرر لكل مواطن", treasury: "الخزينة", revenueToday: "إيراد الضرائب اليوم",
    incomeTax: "ضريبة الدخل", marketTax: "ضريبة السوق", bonuses: "بونصات الحزب", specialty: "التخصص", alliance: "التحالف", enemy: "العدو اللدود",
    pacts: "معاهدات دفاع (نشطة / الكل)", truces: "الهدن", wars: "الحروب النشطة", protects: "الحمايات", unrest: "الاضطراب",
    snapshot: "السنابشوت متجمّع",
  },
  damageRank: {
    title: "الضرر لكل مواطن",
    intro: "ترتيب الدول بالضرر اللي كل مواطن عمله، مش بالضرر الكلي، عشان الدولة الصغيرة اللي بتقاتل بجد ما تتدفنش تحت الكبيرة.",
    perCitizen: "ضرر لكل مواطن", total: "الضرر (كل الوقت)", citizens: "المواطنون", active: "نشط", damage: "الضرر",
    rank: "الترتيب", country: "الدولة", minCitizens: "أقل عدد مواطنين", sortBy: "الترتيب حسب", search: "ابحث عن دولة",
    byPerCitizen: "لكل مواطن", byTotal: "الضرر الكلي", none: "مفيش دولة تطابق التصفية دي.",
    counted: "دول داخلة الترتيب", worldDamage: "الضرر في القائمة دي", leader: "الأعلى لكل مواطن",
    note: "بندخل في الترتيب الدول اللي عملت ضرر بس. «المواطنون» عدد سكان الدولة، و«نشط» اللي لعبوا النهاردة.",
    snapshot: "السنابشوت متجمّع",
  },
  record: {
    title: "سجل ٣٠ يوم",
    intro: "اللي عملته الدولة في آخر تلاتين يوم كاملين: الضرر اللي مواطنيها عملوه، والضرر اللي خدته في المعارك، وكام معركة كسبت وخسرت.",
    dealt: "ضرر اتعمل", taken: "ضرر اتاخد", wins: "معارك مكسوبة", losses: "معارك مخسورة", battles: "معارك خاضها",
    perDay: "الضرر اليومي", mostDamaged: "أكتر دول خدت ضرر", mostDamageDealt: "أكتر دول عملت ضرر",
    window: "الفترة", none: "مفيش سجل للدولة دي في الفترة.", pickCountry: "الدولة", view: "اعرض",
    note: "«ضرر اتعمل» هو ضرر مواطني الدولة في أي مكان قاتلوا فيه. «ضرر اتاخد» هو اللي عملته الجهة المقابلة في المعارك اللي خاضتها الدولة. الأيام بأيام اللعبة (UTC) والفترة بتنتهي إمبارح.",
    snapshot: "السنابشوت متجمّع", loading: "سجل الـ٣٠ يوم لسه ما اتنشرش. بيتجمع مرة في اليوم بره دورة الطلب.",
  },
  diplomacy: {
    title: "خريطة العلاقات",
    intro: "كل علاقات الدولة، مش التحالف الرسمي بس: اتفاقيات دفاع مشترك، هدن، إعلانات حرب، عدو لدود، وحمايات. اختار دولة تشوف كل علاقاتها في مكان واحد.",
    pick: "الدولة", show: "اعرض", legend: "المفتاح", none: "مفيش علاقات.",
    alliance: "تحالف", pact: "اتفاق دفاع مشترك", pactSuspended: "اتفاق موقوف", truce: "هدنة", war: "حرب", enemy: "عدو لدود", protectorate: "حماية", embassy: "سفارة",
    relations: "العلاقات", partners: "الأطراف", counts: "الدولة عندها", viewAll: "كل الدول", viewFocus: "دولة واحدة",
    allWars: "الحروب النشطة", allAlliances: "التحالفات", noAllies: "مش في تحالف", suspended: "موقوف",
    note: "الاتفاق بيربط دولتين بيدافعوا عن بعض؛ الاتفاق الموقوف لسه موجود بس مش سارٍ. الهدنة قانون عدم اعتداء. العدو اللدود بيتحدد بقانون وبيدي بونص ضرر ضده. الحروب هي إعلانات حرب ما انتهتش.",
    snapshot: "السنابشوت متجمّع", loading: "سنابشوت العلاقات لسه ما اتنشرش.",
  },
  marketSpread: {
    title: "فجوة السوق",
    intro: "لكل مادة: أرخص سعر تشتري بيه، وأعلى سعر تبيع بيه، والفرق اللي بينهم.",
    gap: "كل دولة عندها سوق محلي في الـAPI، بس كلهم فاضيين دلوقتي: مفيش عروض بيع ولا شراء ولا تاريخ أسعار. السوق العالمي بالذهب هو الوحيد اللي فيه أوامر، فالصفحة دي بتقراه.",
    item: "المادة", buyAt: "أرخص شراء", sellAt: "أعلى بيع", spread: "الفرق", spreadPercent: "الفرق ٪", volume: "حجم ٢٤ ساعة",
    high: "أعلى ٢٤ ساعة", low: "أقل ٢٤ ساعة", depth: "الأوامر على أفضل الأسعار", specialty: "بتنتج رخيص في",
    withAsks: "مواد معروضة", withBids: "مواد عليها طلب", volumeTotal: "حجم ٢٤ ساعة (ذهب)", none: "مفيش مادة تطابق البحث.",
    note: "الأسعار بالذهب للوحدة، من السوق العالمي. الفرق هو المسافة بين أرخص عرض بيع وأعلى عرض شراء؛ الفرق السالب معناه إن مفيش حد بيشتري فوق أرخص بائع.",
    snapshot: "السنابشوت متجمّع", loading: "سنابشوت السوق لسه ما اتنشرش.",
    search: "ابحث عن مادة",
  },
};

export const STATS = { en: statsEn, ar: statsAr } satisfies Record<Locale, typeof statsEn>;
export type StatsMessages = typeof statsEn;
