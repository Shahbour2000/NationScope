import { z } from "zod";

/**
 * GET /players/{id}. Values beyond the identity/skill fields are preserved only when their observed shape validates.
 * NOT exposed: current health/hunger values, buff/debuff state, skill-reset cooldown, complete owned inventory.
 */
const damageValue = z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).transform((v) => String(v));
const skill = z.object({ code: z.string(), level: z.number(), maxLevel: z.number() }).passthrough();
const ref = z.object({ id: z.string().nullish(), name: z.string().nullish(), role: z.string().nullish() }).passthrough();
const badgeEntry = z.object({ code: z.string().min(1), label: z.string().nullish(), count: z.number().finite().nullish(), firstAt: z.string().nullish(), lastAt: z.string().nullish() }).passthrough();
const activityEntry = z.object({ id: z.string().min(1), kind: z.string().nullish(), summary: z.string().nullish(), createdAt: z.string().nullish() }).passthrough();
const stimulantEntry = z.object({ percent: z.number().finite(), endsAt: z.string().nullish() }).passthrough();
const rankNextEntry = z.object({ code: z.string().nullish(), minDamage: z.number().finite().nullish(), attackBonusPercent: z.number().finite().nullish() }).passthrough();
const equipmentEntry = z.object({
  slot: z.string(), itemCode: z.string(), rarity: z.string().nullish(),
  stats: z.record(z.number().finite()).nullish(), durability: z.number().finite().nullish(),
}).passthrough();
const marketActivity = z.object({ trades: z.number().finite().nullish(), units: z.number().finite().nullish(), value: z.union([z.string(), z.number()]).nullish() }).passthrough();
const economyPeriod = z.object({
  from: z.string().nullish(), to: z.string().nullish(), shiftsWorked: z.number().finite().nullish(), employeeShifts: z.number().finite().nullish(),
  unitsProduced: z.number().finite().nullish(), wagesEarned: z.union([z.string(), z.number()]).nullish(),
  marketBuys: marketActivity.nullish(), marketSells: marketActivity.nullish(),
}).passthrough();
const economy = z.object({ lifetime: economyPeriod.nullish(), recent: economyPeriod.nullish(), companies: z.number().finite().nullish() }).passthrough();
const schema = z.object({
  id: z.string().min(1), username: z.string().min(1), avatarUrl: z.string().nullish(), countryId: z.string().nullish(), level: z.number().nullish(),
  damage: z.object({ total: damageValue.nullish(), day: damageValue.nullish(), week: damageValue.nullish(), month: damageValue.nullish() }).passthrough().nullish(),
  skills: z.array(z.unknown()).nullish(),
  presence: z.object({ online: z.boolean().nullish(), lastActiveAt: z.string().nullish() }).passthrough().nullish(),
  unit: ref.nullish(), party: ref.nullish(), rank: z.object({ code: z.string().nullish(), attackBonusPercent: z.number().finite().nullish(), minDamage: z.number().finite().nullish(), next: rankNextEntry.nullish() }).passthrough().nullish(),
  bio: z.string().nullish(), bannerUrl: z.string().nullish(), premium: z.boolean().nullish(), referrals: z.number().finite().nullish(),
  xp: z.number().finite().nullish(), xpLevelStart: z.number().finite().nullish(), xpNextLevel: z.number().finite().nullish(),
  homeRegionId: z.string().nullish(), regionId: z.string().nullish(), stimulant: stimulantEntry.nullish(),
  badges: z.array(z.unknown()).nullish(), history: z.array(z.unknown()).nullish(),
  roles: z.object({ offices: z.array(z.string()).nullish() }).passthrough().nullish(),
  prestige: z.number().int().nonnegative().nullish(), economy: economy.nullish(),
  /** Kept as unknown: a malformed equipment block must not make the whole profile unreadable; rows are validated one by one in parsePlayer. */
  equipment: z.unknown().nullish(), joinedAt: z.string().nullish(),
}).passthrough();

export interface PlayerSkill { code: string; level: number; maxLevel: number }
/** Why a profile equipment row (or the whole block) was not accepted. Rejected rows are reported, never silently dropped. */
export type PlayerEquipmentIssueReason = 'not-an-array' | 'not-an-object' | 'missing-slot' | 'missing-item-code' | 'invalid-stats' | 'invalid-durability' | 'malformed';
export interface PlayerEquipmentIssue { index: number; slot: string | null; reason: PlayerEquipmentIssueReason }
export interface PlayerEquipmentEntry { slot: string; itemCode: string; rarity: string | null; stats: Record<string, number> | null; durability: number | null }
export interface PlayerMarketActivity { trades: number | null; units: number | null; value: string | number | null }
export interface PlayerEconomyPeriod {
  from: string | null; to: string | null; shiftsWorked: number | null; employeeShifts: number | null; unitsProduced: number | null;
  wagesEarned: string | number | null; marketBuys: PlayerMarketActivity | null; marketSells: PlayerMarketActivity | null;
}
export interface PlayerEconomy { lifetime: PlayerEconomyPeriod | null; recent: PlayerEconomyPeriod | null; companies: number | null }
/** One badge the player has earned (the API reports how often and when it was first/last earned). */
export interface PlayerBadge { code: string; label: string; count: number; firstAt: string | null; lastAt: string | null }
/** One row of the public activity feed attached to the profile. */
export interface PlayerActivity { id: string; kind: string | null; summary: string; at: string | null }
/** Active stimulant: a positive percent is a buff, a negative one a debuff; both end at endsAt. */
export interface PlayerStimulant { percent: number; endsAt: string | null }
export interface PlayerProfile {
  id: string; name: string; avatar: string | null; countryId: string | null; level: number | null;
  damage: { total: string | null; day: string | null; week: string | null; month: string | null };
  /** Raw valid skill entries (classification applies its own eligibility rules). Empty when the response has none. */
  skills: PlayerSkill[]; hasSkills: boolean;
  online: boolean | null; lastActiveAt: string | null; unit: { id: string; name: string; role: string | null } | null; party: { id: string; name: string; role: string | null } | null;
  rankCode: string | null; rankAttackBonusPercent: number | null; rankMinDamage: number | null;
  /** The next rank as the API reports it, for the progress bar (null at the top rank). */
  rankNext: { code: string | null; minDamage: number | null; attackBonusPercent: number | null } | null;
  bio: string | null; premium: boolean; referrals: number | null;
  /** XP progress inside the current level: current XP, the level's floor and the next level's floor. */
  levelProgress: { xp: number; levelStart: number; next: number } | null;
  homeRegionId: string | null; regionId: string | null; stimulant: PlayerStimulant | null;
  badges: PlayerBadge[]; activity: PlayerActivity[]; offices: string[];
  prestige: number | null; economy: PlayerEconomy | null; /** Snapshot attached to the profile; not an owned-inventory listing. */ equipment: PlayerEquipmentEntry[] | null;
  /** Rows of the equipment block that failed validation (null when no equipment block was present). */
  equipmentIssues: PlayerEquipmentIssue[] | null;
  joinedAt: string | null;
}

function issueReason(error: z.ZodError): PlayerEquipmentIssueReason {
  const path = error.issues[0]?.path[0];
  if (path === "slot") return "missing-slot";
  if (path === "itemCode") return "missing-item-code";
  if (path === "stats") return "invalid-stats";
  if (path === "durability") return "invalid-durability";
  return "malformed";
}
/** Row-by-row validation: valid rows are kept as observed, invalid rows become issues (with the slot when it is readable). */
function parseEquipment(raw: unknown): { equipment: PlayerEquipmentEntry[] | null; equipmentIssues: PlayerEquipmentIssue[] | null } {
  if (raw === undefined || raw === null) return { equipment: null, equipmentIssues: null };
  if (!Array.isArray(raw)) return { equipment: null, equipmentIssues: [{ index: -1, slot: null, reason: "not-an-array" }] };
  const equipment: PlayerEquipmentEntry[] = [], issues: PlayerEquipmentIssue[] = [];
  raw.forEach((entry, index) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) { issues.push({ index, slot: null, reason: "not-an-object" }); return; }
    const parsed = equipmentEntry.safeParse(entry);
    if (parsed.success) { equipment.push({ slot: parsed.data.slot, itemCode: parsed.data.itemCode, rarity: parsed.data.rarity ?? null, stats: parsed.data.stats ?? null, durability: parsed.data.durability ?? null }); return; }
    const slot = (entry as { slot?: unknown }).slot;
    issues.push({ index, slot: typeof slot === "string" && slot ? slot : null, reason: issueReason(parsed.error) });
  });
  return { equipment, equipmentIssues: issues };
}

const MEDIA = /^\/media\/[A-Za-z0-9._/-]+$/;
const media = (p: string | null | undefined, o: string) => (p && MEDIA.test(p) && !p.split("/").includes("..") ? `${o}${p}` : null);
const idOk = (s: string | null | undefined): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(s);

export function parsePlayer(raw: unknown, origin: string): PlayerProfile | null {
  const r = schema.safeParse(raw);
  if (!r.success) return null;
  const v = r.data;
  const skills: PlayerSkill[] = [];
  for (const s of v.skills ?? []) { const p = skill.safeParse(s); if (p.success) skills.push({ code: p.data.code, level: p.data.level, maxLevel: p.data.maxLevel }); }
  const { equipment, equipmentIssues } = parseEquipment(v.equipment);
  const badges: PlayerBadge[] = [];
  for (const b of v.badges ?? []) {
    const p = badgeEntry.safeParse(b);
    if (p.success) badges.push({ code: p.data.code, label: p.data.label?.trim() || p.data.code, count: p.data.count ?? 1, firstAt: p.data.firstAt ?? null, lastAt: p.data.lastAt ?? null });
  }
  badges.sort((a, b) => b.count - a.count);
  const activity: PlayerActivity[] = [];
  for (const a of v.history ?? []) {
    const p = activityEntry.safeParse(a);
    if (p.success && p.data.summary?.trim()) activity.push({ id: p.data.id, kind: p.data.kind ?? null, summary: p.data.summary.trim(), at: p.data.createdAt ?? null });
  }
  activity.sort((a, b) => Date.parse(b.at ?? "") - Date.parse(a.at ?? ""));
  const activity = (p: z.infer<typeof economyPeriod> | null | undefined): PlayerEconomyPeriod | null => p ? ({
    from: p.from ?? null, to: p.to ?? null, shiftsWorked: p.shiftsWorked ?? null, employeeShifts: p.employeeShifts ?? null,
    unitsProduced: p.unitsProduced ?? null, wagesEarned: p.wagesEarned ?? null,
    marketBuys: p.marketBuys ? { trades: p.marketBuys.trades ?? null, units: p.marketBuys.units ?? null, value: p.marketBuys.value ?? null } : null,
    marketSells: p.marketSells ? { trades: p.marketSells.trades ?? null, units: p.marketSells.units ?? null, value: p.marketSells.value ?? null } : null,
  }) : null;
  const link = (x: z.infer<typeof ref> | null | undefined) => (x && idOk(x.id) && x.name ? { id: x.id, name: x.name, role: x.role ?? null } : null);
  return {
    id: v.id, name: v.username, avatar: media(v.avatarUrl, origin), countryId: v.countryId ?? null, level: v.level ?? null,
    damage: { total: v.damage?.total ?? null, day: v.damage?.day ?? null, week: v.damage?.week ?? null, month: v.damage?.month ?? null },
    skills, hasSkills: skills.length > 0, online: v.presence?.online ?? null, lastActiveAt: v.presence?.lastActiveAt ?? null,
    unit: link(v.unit), party: link(v.party), rankCode: v.rank?.code ?? null,
    rankNext: v.rank?.next ? { code: v.rank.next.code ?? null, minDamage: v.rank.next.minDamage ?? null, attackBonusPercent: v.rank.next.attackBonusPercent ?? null } : null,
    bio: v.bio?.trim() || null, premium: v.premium === true, referrals: v.referrals ?? null,
    levelProgress: v.xp != null && v.xpNextLevel != null && v.xpNextLevel > (v.xpLevelStart ?? 0)
      ? { xp: v.xp, levelStart: v.xpLevelStart ?? 0, next: v.xpNextLevel } : null,
    homeRegionId: idOk(v.homeRegionId) ? v.homeRegionId : null, regionId: idOk(v.regionId) ? v.regionId : null,
    stimulant: v.stimulant && Number.isFinite(v.stimulant.percent) ? { percent: v.stimulant.percent, endsAt: v.stimulant.endsAt ?? null } : null,
    badges, activity, offices: (v.roles?.offices ?? []).filter((o) => typeof o === "string" && o.length > 0),
    rankAttackBonusPercent: v.rank?.attackBonusPercent ?? null, rankMinDamage: v.rank?.minDamage ?? null,
    prestige: v.prestige ?? null,
    economy: v.economy ? { lifetime: activity(v.economy.lifetime), recent: activity(v.economy.recent), companies: v.economy.companies ?? null } : null,
    equipment, equipmentIssues, joinedAt: v.joinedAt ?? null,
  };
}
