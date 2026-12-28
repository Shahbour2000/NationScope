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
};

export const STATS = { en: statsEn, ar: statsAr } satisfies Record<Locale, typeof statsEn>;
export type StatsMessages = typeof statsEn;
