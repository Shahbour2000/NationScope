/**
 * Snapshots are collected out of band (scripts/snapshot.mjs, run by the scheduled
 * workflow in .github/workflows/snapshots.yml) and committed to this repository's
 * `data` branch. Pages read them instead of fanning out to the game API inside a
 * render: no request cost, no rate-limit risk, and a predictable render.
 *
 * One fetch per hour per instance. When the snapshot cannot be read the caller gets
 * null and shows its own empty state, so a page never invents numbers.
 */

export interface SnapAlliance {
  id: string; name: string; scheme: string | null; status: string | null; leaderCountryId: string | null;
  members: string[]; memberCount: number; development: number | null; sharePercent: number | null;
  damageBonusPercent: number | null; createdAt: string | null; disbandedAt: string | null;
}

export interface SnapWar {
  id: string; countryA: string; countryB: string; declaredBy: string; status: string;
  declaredAt: string | null; endedAt: string | null; activeBattles: number; finishedBattles: number;
}

export interface SnapCountry {
  id: string; name: string; scheme: string | null;
  citizens: number | null; activeCitizens: number | null; regions: number | null;
  coreRegions: number | null; coreHeld: number | null; development: number | null;
  worldSharePercent: number | null; specializedItem: string | null; capitalHeld: boolean | null;
  incomeTax: number | null; marketTax: number | null;
  alliance: { id: string; name: string; status: string | null } | null;
  enemy: { countryId: string; suspended?: boolean } | null;
  protectorId: string | null;
  protects: { countryId: string; startsAt: string | null; endsAt: string | null }[];
  pacts: { otherCountryId: string; status: string; startsAt: string | null }[];
  nonAggression: { otherCountryId: string; reason: string | null; endsAt: string | null }[];
  wars: { id: string; otherCountryId: string; declaredBy: string; declaredAt: string | null }[];
  embassiesAbroad: { countryId: string; mutual: boolean; openedAt: string | null }[];
  embassiesHosted: { countryId: string; mutual: boolean; openedAt: string | null }[];
  treasury: { money: string | null; resources: Record<string, number> };
  taxes: { income: number | null; market: number | null; production: number | null; selfWork: number | null; max: number | null; revenueToday: string | null; revenueYesterday: string | null } | null;
  party: { name: string; ethics: Record<string, number> | null; choices: string[]; effects: Record<string, number> } | null;
  damage: string | null;
  developmentHistory: { dayKey: string; development: number | null; activeCitizens: number | null; regionCount: number | null }[];
  diplomaticHistory: { id: string; kind: string; countryA: string; countryB: string; allianceId: string | null; createdAt: string }[];
  unrest: number | null;
}

export interface CountriesSnapshot {
  generatedAt: string; source: string; worldDevelopment: number | null; serverTime: string | null;
  alliances: SnapAlliance[]; wars: SnapWar[]; countries: Record<string, SnapCountry>;
}

const REMOTE = (process.env.NATIONSCOPE_SNAPSHOT_BASE ?? "https://raw.githubusercontent.com/Shahbour2000/NationScope/data/snapshots").replace(/\/+$/, "");

/** The snapshot, or null when it has not been published yet. */
export async function getCountriesSnapshot(): Promise<CountriesSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/countries.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as CountriesSnapshot;
    return data && typeof data === "object" && data.countries ? data : null;
  } catch {
    return null;
  }
}

export interface CountryRecord {
  dealtByDay: Record<string, number>;
  dealt: number; taken: number; wins: number; losses: number;
  asAttacker: number; asDefender: number; battles: number;
  firstCovered: string | null; listTruncated: boolean;
}

export interface RecordsSnapshot {
  generatedAt: string; source: string;
  window: { from: string; to: string; days: number };
  days: string[];
  countries: Record<string, CountryRecord>;
}

/** The 30-day record per country, or null when it has not been published yet. */
export async function getRecordsSnapshot(): Promise<RecordsSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/records.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as RecordsSnapshot;
    return data && typeof data === "object" && data.countries ? data : null;
  } catch {
    return null;
  }
}

export interface MarketItem {
  itemCode: string; currency: string;
  bestAsk: number | null; askQty: number | null; bestBid: number | null; bidQty: number | null; last: number | null;
  spread: number | null; spreadPercent: number | null;
  asks: { price: number | null; qty: number | null; orders: number | null }[];
  bids: { price: number | null; qty: number | null; orders: number | null }[];
  volume24h: number | null; high24h: number | null; low24h: number | null; close24hAgo: number | null; buckets: number;
}

export interface MarketSnapshot { generatedAt: string; source: string; items: MarketItem[] }

/** The global market spread, or null when it has not been published yet. */
export async function getMarketSnapshot(): Promise<MarketSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/market.json`, { next: { revalidate: 900 } });
    if (!res.ok) return null;
    const data = (await res.json()) as MarketSnapshot;
    return data && Array.isArray(data.items) ? data : null;
  } catch {
    return null;
  }
}

export interface SnapEmployee { userId: string; username: string; /** Money string in 1/10,000 gold, like every amount the API sends. */ wagePerPoint: string | null; workCount: number | null; hiredAt: string | null }
export interface SnapCompany {
  id: string; name: string | null; itemCode: string | null; countryId: string | null; regionId: string | null;
  ownerId: string | null; ownerName: string | null; workers: number | null; level: number | null;
  value: string | null; invested: string | null; createdAt: string | null;
  employees: SnapEmployee[]; agents: { skill: string | null; wagePerHour: number | null; pointsPerHour: number | null; hoursWorked: number | null }[];
}

export interface CompaniesSnapshot { generatedAt: string; source: string; total: number; companies: SnapCompany[] }

export interface CitizensSnapshot {
  generatedAt: string; source: string; total: number;
  byUser: Record<string, string>;
  countries: Record<string, { id: string; username: string; countryId: string; active: boolean; level: number | null; lastActiveAt: string | null; regionId: string | null }[]>;
}

export async function getCompaniesSnapshot(): Promise<CompaniesSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/companies.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as CompaniesSnapshot;
    return data && Array.isArray(data.companies) ? data : null;
  } catch { return null; }
}

export async function getCitizensSnapshot(): Promise<CitizensSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/citizens.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as CitizensSnapshot;
    return data && data.byUser ? data : null;
  } catch { return null; }
}
