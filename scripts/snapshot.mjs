#!/usr/bin/env node
/**
 * Builds the static snapshots the heavy pages read instead of calling the game API.
 *
 * Why: the game API allows 60 requests per minute per IP and the site runs on a free
 * plan where every request inside a page render costs Active CPU. A page that needed
 * 181 country calls or 30 ranking calls would be slow and expensive, so the collecting
 * happens here, out of band (a scheduled GitHub Action), and the pages read the JSON.
 *
 *   node scripts/snapshot.mjs --part=countries   # country profiles + diplomacy graph
 *   node scripts/snapshot.mjs --part=records     # 30-day war/damage record per country
 *   node scripts/snapshot.mjs --part=market      # global market spread per item
 *   node scripts/snapshot.mjs --part=companies   # companies and employment
 *   node scripts/snapshot.mjs --part=map         # region geometry + ownership timeline for the history map
 *   node scripts/snapshot.mjs --part=all
 *
 * Every response is cached under .snapshot-cache/, so a run that hits its time budget
 * resumes where it stopped: just run it again with the same --part. Nothing is written
 * to snapshots/ until a part has all the responses it needs.
 *
 * Options: --pace <req/min> (default 36, under the 60 limit)  --max-seconds <n> (default 100)
 *          --base <origin>  --out <dir>  --cache <dir>  --force (ignore the response cache)
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const get = (k, d) => {
  const inline = args.find((a) => a.startsWith(`${k}=`));
  if (inline) return inline.slice(k.length + 1);
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};

const BASE = get("--base", "https://app.ageofnations.world").replace(/\/+$/, "");
const OUT = path.resolve(get("--out", "snapshots"));
const CACHE = path.resolve(get("--cache", ".snapshot-cache"));
const PART = get("--part", "all");
const PACE = Math.max(6, Number(get("--pace", "36")));
const MAX_SECONDS = Number(get("--max-seconds", "100"));
const FORCE = args.includes("--force");

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const started = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;
let cacheHits = 0;
const overBudget = () => (Date.now() - started) / 1000 > MAX_SECONDS;

const stamps = [];
async function pace() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > 60_000) stamps.shift();
    if (stamps.length < PACE) { stamps.push(now); return; }
    await sleep(500);
  }
}

const key = (s) => s.replace(/[^A-Za-z0-9_.-]/g, "_");

async function api(pathname, cacheKey = pathname) {
  const file = path.join(CACHE, `${key(cacheKey)}.json`);
  if (!FORCE && fs.existsSync(file)) { cacheHits++; return JSON.parse(fs.readFileSync(file, "utf8")); }
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    await pace();
    requests++;
    try {
      const res = await fetch(`${BASE}/api/v1${pathname}`, { headers: { accept: "application/json" } });
      if (res.status === 429) {
        const wait = Number(res.headers.get("retry-after") || 15);
        console.log(`  429 on ${pathname}, waiting ${wait}s`);
        await sleep((wait + 1) * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`${pathname} -> ${res.status} ${res.statusText}`);
      const data = await res.json();
      fs.writeFileSync(file, JSON.stringify(data));
      return data;
    } catch (error) {
      lastError = error;
      await sleep(1500 * (attempt + 1));
    }
  }
  throw lastError ?? new Error(`${pathname} failed`);
}

const list = (data, k) => (Array.isArray(data) ? data : (data?.[k] ?? []));
const num = (v) => (v === null || v === undefined ? null : typeof v === "number" ? v : Number(v));
const write = (name, value) => {
  fs.writeFileSync(path.join(OUT, name), `${JSON.stringify(value)}\n`);
  console.log(`  wrote ${name} (${(fs.statSync(path.join(OUT, name)).size / 1024).toFixed(0)} KB)`);
};

/** Days in a window, newest last, as YYYY-MM-DD in UTC (the game's day boundary). */
function lastDays(count) {
  const out = [];
  const today = new Date();
  for (let i = count; i >= 1; i--) out.push(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10));
  return out;
}

// ---------------------------------------------------------------- countries

async function partCountries() {
  console.log("countries: list + profiles + alliances + wars");
  const listData = await api("/countries", "countries");
  const countries = list(listData, "countries");
  const [alliances, warsActive, warsEnded] = await Promise.all([
    api("/alliances", "alliances"),
    api("/wars?status=active", "wars_active"),
    api("/wars?status=ended", "wars_ended").catch(() => []),
  ]);

  const profiles = {};
  const pending = [];
  for (const c of countries) {
    if (!c?.id) continue;
    const cached = fs.existsSync(path.join(CACHE, `${key(`country_${c.id}`)}.json`));
    if (!cached && overBudget()) { pending.push(c.id); continue; }
    if (!cached) console.log(`  profile ${c.id}`);
    profiles[c.id] = await api(`/countries/${c.id}`, `country_${c.id}`);
  }
  if (pending.length) {
    console.log(`  ${pending.length} profiles still missing (${pending.slice(0, 6).join(", ")}…). Run the same command again.`);
    return false;
  }

  // Embassy lists are one call per country and the country profile page already reads them live,
  // so the graph does not need them. --with-embassies adds them back.
  const embassies = {};
  const embassyPending = [];
  for (const c of (args.includes("--with-embassies") ? countries : [])) {
    const k = `embassies_${c.id}`;
    const cached = fs.existsSync(path.join(CACHE, `${key(k)}.json`));
    if (!cached && overBudget()) { embassyPending.push(c.id); continue; }
    embassies[c.id] = await api(`/countries/${c.id}/embassies`, k);
  }
  if (embassyPending.length) {
    console.log(`  ${embassyPending.length} embassy lists still missing. Run the same command again.`);
    return false;
  }

  const out = {
    generatedAt: new Date().toISOString(),
    source: BASE,
    worldDevelopment: num(listData?.worldDevelopment),
    serverTime: listData?.serverTime ?? null,
    alliances: list(alliances, "alliances").map((a) => ({
      id: a.id, name: a.name, scheme: a.scheme, status: a.status, leaderCountryId: a.leaderCountryId,
      members: a.members ?? [], memberCount: a.memberCount ?? (a.members ?? []).length,
      development: num(a.development), sharePercent: num(a.sharePercent), damageBonusPercent: num(a.damageBonusPercent),
      createdAt: a.createdAt ?? null, disbandedAt: a.disbandedAt ?? null,
    })),
    wars: [...list(warsActive, "wars"), ...list(warsEnded, "wars")].map((w) => ({
      id: w.id, countryA: w.countryA, countryB: w.countryB, declaredBy: w.declaredBy, status: w.status,
      declaredAt: w.declaredAt ?? null, endedAt: w.endedAt ?? null, activeBattles: w.activeBattles ?? 0, finishedBattles: w.finishedBattles ?? 0,
    })),
    countries: Object.fromEntries(countries.filter((c) => c?.id && profiles[c.id]).map((c) => {
      const p = profiles[c.id];
      const e = embassies[c.id] ?? {};
      return [c.id, {
        id: c.id, name: c.name, scheme: c.scheme ?? null,
        citizens: num(c.citizens), activeCitizens: num(c.activeCitizens), regions: num(c.regions),
        coreRegions: num(c.coreRegions), coreHeld: num(c.coreHeld), development: num(c.development),
        worldSharePercent: num(c.worldSharePercent), specializedItem: c.specializedItem ?? null, capitalHeld: c.capitalHeld ?? null,
        incomeTax: num(c.incomeTax), marketTax: num(c.marketTax),
        alliance: c.alliance ? { id: c.alliance.id, name: c.alliance.name, status: c.alliance.status ?? null } : null,
        enemy: c.enemyCountryId ? { countryId: c.enemyCountryId } : (p.enemy ? { countryId: p.enemy.countryId, suspended: !!p.enemy.suspended } : null),
        protectorId: c.protectorId ?? null,
        protects: (p.protects ?? []).map((x) => ({ countryId: x.countryId, startsAt: x.startsAt ?? null, endsAt: x.endsAt ?? null })),
        pacts: (p.pacts ?? []).map((x) => ({ otherCountryId: x.otherCountryId, status: x.status, startsAt: x.startsAt ?? null })),
        nonAggression: (p.nonAggression ?? []).map((x) => ({ otherCountryId: x.otherCountryId, reason: x.reason ?? null, endsAt: x.endsAt ?? null })),
        wars: (p.wars ?? []).map((x) => ({ id: x.id, otherCountryId: x.otherCountryId, declaredBy: x.declaredBy, declaredAt: x.declaredAt ?? null })),
        embassiesAbroad: (e.abroad ?? []).map((x) => ({ countryId: x.countryId, mutual: !!x.mutual, openedAt: x.openedAt ?? null })),
        embassiesHosted: (e.hosted ?? []).map((x) => ({ countryId: x.countryId, mutual: !!x.mutual, openedAt: x.openedAt ?? null })),
        treasury: { money: p.treasury?.money ?? null, resources: p.treasury?.resources ?? {} },
        taxes: p.taxes ? { income: num(p.taxes.income), market: num(p.taxes.market), production: num(p.taxes.production), selfWork: num(p.taxes.selfWork), max: num(p.taxes.max), revenueToday: p.taxes.revenueToday ?? null, revenueYesterday: p.taxes.revenueYesterday ?? null } : null,
        party: p.rulingParty ? { name: p.rulingParty.name, ethics: p.rulingParty.ethics ?? null, choices: p.rulingParty.choices ?? [], effects: p.rulingParty.effects ?? {} } : null,
        damage: p.rankings?.countryDamage ?? null,
        developmentHistory: (p.developmentHistory ?? []).map((x) => ({ dayKey: x.dayKey, development: num(x.development), activeCitizens: num(x.activeCitizens), regionCount: num(x.regionCount) })),
        diplomaticHistory: (p.diplomaticHistory ?? []).slice(0, 12).map((x) => ({ id: x.id, kind: x.kind, countryA: x.countryA, countryB: x.countryB, allianceId: x.allianceId ?? null, createdAt: x.createdAt })),
        unrest: num(p.unrest?.value),
      }];
    })),
  };
  write("countries.json", out);
  return true;
}

// ------------------------------------------------------------------ records

async function partRecords() {
  console.log("records: 30-day damage and battle record per country");
  const countries = list(await api("/countries", "countries"), "countries").filter((c) => c?.id);
  const days = lastDays(30);
  const from = `${days[0]}T00:00:00.000Z`;

  const archive = await api("/rankings/countryDamage/archive", "countryDamage_archive");
  const have = new Set(list(archive, "periods").map((p) => p.periodKey));

  // Damage each country's citizens dealt, one call per day (each call covers every country).
  const daily = {};
  for (const day of days) {
    const pk = `d:${day}`;
    if (!have.has(pk)) { daily[day] = null; continue; }
    const data = await api(`/rankings/countryDamage?period=daily&periodKey=${encodeURIComponent(pk)}&limit=100`, `cd_${day}`);
    daily[day] = Object.fromEntries(list(data, "rows").map((r) => [r.subjectId, num(r.value) ?? 0]));
  }

  // Finished battles per country, then one detail call per distinct battle for the totals.
  const battlesByCountry = {};
  const missingLists = [];
  for (const c of countries) {
    const k = `battles_${c.id}`;
    const cached = fs.existsSync(path.join(CACHE, `${key(k)}.json`));
    if (!cached && overBudget()) { missingLists.push(c.id); continue; }
    battlesByCountry[c.id] = list(await api(`/battles?status=finished&countryId=${c.id}&limit=100`, k), "battles");
  }
  if (missingLists.length) {
    console.log(`  ${missingLists.length} battle lists still missing. Run the same command again.`);
    return false;
  }

  const wanted = new Map();
  for (const rows of Object.values(battlesByCountry)) {
    for (const b of rows) {
      if (!b?.id || !b.endedAt || b.endedAt < from) continue;
      wanted.set(b.id, b);
    }
  }
  console.log(`  ${wanted.size} battles in the window`);

  const totals = {};
  const missingDetails = [];
  for (const id of wanted.keys()) {
    const k = `battle_${id}`;
    const cached = fs.existsSync(path.join(CACHE, `${key(k)}.json`));
    if (!cached && overBudget()) { missingDetails.push(id); continue; }
    const d = await api(`/battles/${id}`, k);
    totals[id] = {
      attacker: num(d?.totals?.attacker?.damage) ?? null,
      defender: num(d?.totals?.defender?.damage) ?? null,
    };
  }
  if (missingDetails.length) {
    console.log(`  ${missingDetails.length} battle details still missing. Run the same command again.`);
    return false;
  }

  const per = Object.fromEntries(countries.map((c) => [c.id, { dealtByDay: {}, dealt: 0, taken: 0, wins: 0, losses: 0, asAttacker: 0, asDefender: 0, battles: 0, firstCovered: null }]));
  for (const day of days) {
    for (const [id, value] of Object.entries(daily[day] ?? {})) {
      if (!per[id]) continue;
      per[id].dealtByDay[day] = value;
      per[id].dealt += value;
    }
  }
  for (const b of wanted.values()) {
    const t = totals[b.id];
    if (!t) continue;
    const a = per[b.attackerCountryId];
    const d = per[b.defenderCountryId];
    if (a) { a.battles++; a.asAttacker++; if (t.defender !== null) a.taken += t.defender; if (b.winner === "attacker") a.wins++; else if (b.winner === "defender") a.losses++; }
    if (d) { d.battles++; d.asDefender++; if (t.attacker !== null) d.taken += t.attacker; if (b.winner === "defender") d.wins++; else if (b.winner === "attacker") d.losses++; }
  }
  for (const c of countries) {
    const rows = battlesByCountry[c.id] ?? [];
    const inWindow = rows.filter((b) => b.endedAt && b.endedAt >= from);
    per[c.id].firstCovered = inWindow.length ? inWindow[inWindow.length - 1].endedAt.slice(0, 10) : null;
    per[c.id].listTruncated = rows.length >= 100 && !!rows[rows.length - 1]?.endedAt && rows[rows.length - 1].endedAt >= from;
  }

  write("records.json", {
    generatedAt: new Date().toISOString(),
    source: BASE,
    window: { from: days[0], to: days[days.length - 1], days: days.length },
    days,
    countries: per,
  });
  return true;
}

// ------------------------------------------------------------------- market

async function partMarket() {
  console.log("market: global spread per item");
  const rows = list(await api("/market", "market_global"), "");
  const items = [];
  for (const row of rows) {
    const code = row.itemCode;
    if (!code) continue;
    const [orders, history] = await Promise.all([
      api(`/market/${code}/orders`, `orders_${code}`).catch(() => null),
      api(`/market/${code}/history?hours=24`, `history_${code}`).catch(() => []),
    ]);
    const buckets = list(history, "");
    const volume = buckets.reduce((n, b) => n + (num(b.volume) ?? 0), 0);
    const closes = buckets.map((b) => num(b.close)).filter((v) => v !== null);
    const high = buckets.map((b) => num(b.high)).filter((v) => v !== null);
    const low = buckets.map((b) => num(b.low)).filter((v) => v !== null);
    const ask = num(row.bestAsk);
    const bid = num(row.bestBid);
    items.push({
      itemCode: code, currency: row.currency,
      bestAsk: ask, askQty: num(row.askQty), bestBid: bid, bidQty: num(row.bidQty), last: num(row.last),
      spread: ask !== null && bid !== null ? ask - bid : null,
      spreadPercent: ask !== null && bid !== null && ask > 0 ? ((ask - bid) / ask) * 100 : null,
      asks: list(orders?.asks, "").slice(0, 6).map((o) => ({ price: num(o.price), qty: num(o.qty), orders: num(o.orders) })),
      bids: list(orders?.bids, "").slice(0, 6).map((o) => ({ price: num(o.price), qty: num(o.qty), orders: num(o.orders) })),
      volume24h: volume || null,
      high24h: high.length ? Math.max(...high) : null,
      low24h: low.length ? Math.min(...low) : null,
      close24hAgo: closes.length ? closes[0] : null,
      buckets: buckets.length,
    });
  }
  write("market.json", { generatedAt: new Date().toISOString(), source: BASE, items });
  return true;
}

// ----------------------------------------------------------------- citizens

async function partCitizens() {
  console.log("citizens: who lives where, so a company owner has a nationality");
  const countries = list(await api("/countries", "countries"), "countries").filter((c) => c?.id);
  const out = {};
  const pending = [];
  for (const c of countries) {
    if (!c.citizens) continue;
    const k = `citizens_${c.id}`;
    const cached = fs.existsSync(path.join(CACHE, `${key(k)}.json`));
    if (!cached && overBudget()) { pending.push(c.id); continue; }
    const people = [];
    let offset = 0;
    for (;;) {
      const data = await api(`/countries/${c.id}/citizens?limit=100&offset=${offset}`, `${k}_${offset}`);
      const rows = list(data, "citizens");
      for (const r of rows) {
        people.push({ id: r.id, username: r.username, countryId: r.countryId ?? c.id, active: !!r.active, level: num(r.level), lastActiveAt: r.lastActiveAt ?? null, regionId: r.regionId ?? null });
      }
      if (!data?.hasMore || rows.length === 0) break;
      offset += rows.length;
      if (overBudget()) { pending.push(c.id); break; }
    }
    out[c.id] = people;
  }
  if (pending.length) {
    console.log(`  ${pending.length} citizen lists still missing. Run the same command again.`);
    return false;
  }
  const byUser = {};
  for (const [cid, people] of Object.entries(out)) for (const p of people) byUser[p.id] = cid;
  write("citizens.json", { generatedAt: new Date().toISOString(), source: BASE, total: Object.keys(byUser).length, byUser, countries: out });
  return true;
}

// ---------------------------------------------------------------- companies

async function partCompanies() {
  console.log("companies: every company and who works in it");
  const first = await api("/companies?limit=100&offset=0", "companies_1");
  const total = num(first?.total) ?? null;
  const pages = total ? Math.ceil(total / 100) : 22;
  const companies = [...list(first, "companies")];
  for (let page = 2; page <= pages; page++) {
    if (overBudget()) { console.log(`  stopped at page ${page - 1}/${pages}. Run the same command again.`); return false; }
    const offset = (page - 1) * 100;
    companies.push(...list(await api(`/companies?limit=100&offset=${offset}`, `companies_${page}`), "companies"));
  }
  // Only companies that actually employ someone need a detail call: the list already
  // carries the worker count, and a detail call for all 2,000+ companies would cost
  // most of an hour of the API's 60-per-minute budget for nothing.
  const hiring = companies.filter((c) => (num(c.workers) ?? 0) > 0);
  console.log(`  ${hiring.length} of ${companies.length} companies have workers`);
  const details = {};
  const missing = [];
  for (const c of hiring) {
    if (!c?.id) continue;
    const k = `company_${c.id}`;
    const cached = fs.existsSync(path.join(CACHE, `${key(k)}.json`));
    if (!cached && overBudget()) { missing.push(c.id); continue; }
    details[c.id] = await api(`/companies/${c.id}`, k);
  }
  if (missing.length) { console.log(`  ${missing.length} company details still missing. Run the same command again.`); return false; }

  write("companies.json", {
    generatedAt: new Date().toISOString(),
    source: BASE,
    total: companies.length,
    companies: companies.map((c) => {
      const d = details[c.id] ?? {};
      return {
        id: c.id, name: c.name ?? d.name ?? null, itemCode: c.itemCode ?? d.itemCode ?? null,
        countryId: c.countryId ?? d.countryId ?? null, regionId: c.regionId ?? d.regionId ?? null,
        ownerId: c.owner?.id ?? d.owner?.id ?? null, ownerName: c.owner?.username ?? d.owner?.username ?? null,
        workers: num(c.workers ?? d.workerCount),
        level: num(c.level ?? d.level), value: c.value ?? d.value ?? null, invested: c.invested ?? d.invested ?? null,
        createdAt: c.createdAt ?? d.createdAt ?? null,
        employees: (d.workers ?? []).map((w) => ({ userId: w.userId, username: w.username, wagePerPoint: w.wagePerPoint ?? null, workCount: w.workCount ?? null, hiredAt: w.hiredAt ?? null })),
        agents: (d.agents ?? []).map((a) => ({ skill: a.skill ?? null, wagePerHour: a.wagePerHour ?? null, pointsPerHour: a.pointsPerHour ?? null, hoursWorked: a.hoursWorked ?? null })),
      };
    }),
  });
  return true;
}


// -------------------------------------------------------------------- map

/** The map files the game's own front end loads. The version suffix is the one the client asks for today. */
const MAP_VERSION = "my2rvmw7";
/** Degrees. Coarse enough to cut the file to a fraction, fine enough that coastlines still read at zoom 8. */
const MAP_TOLERANCE = Number(get("--tolerance", "0.08"));
/** Projection box. Web Mercator, cropped to the inhabited world (Antarctica is dropped). */
const MAP_W = 1000;
const MAP_MIN_Y = Math.log(Math.tan(Math.PI / 4 + (-56 * Math.PI) / 360));
const MAP_MAX_Y = Math.log(Math.tan(Math.PI / 4 + (84 * Math.PI) / 360));
const MAP_H = Math.round((MAP_W * (MAP_MAX_Y - MAP_MIN_Y)) / (2 * Math.PI));

/** Fetches a non-/api asset (the game's GeoJSON) through the same cache and pacing as the API calls. */
async function asset(pathname, name) {
  const file = path.join(CACHE, `${key(name)}.json`);
  if (!FORCE && fs.existsSync(file)) { cacheHits++; return JSON.parse(fs.readFileSync(file, "utf8")); }
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    await pace();
    requests++;
    try {
      const res = await fetch(`${BASE}${pathname}`, { headers: { accept: "application/geo+json" } });
      if (!res.ok) throw new Error(`${pathname} -> ${res.status}`);
      const data = await res.json();
      fs.writeFileSync(file, JSON.stringify(data));
      return data;
    } catch (error) { lastError = error; await sleep(1500 * (attempt + 1)); }
  }
  throw lastError ?? new Error(`${pathname} failed`);
}

/** Douglas-Peucker on one ring, tolerance in degrees. Keeps the map's shape while cutting the file to a third. */
function thin(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const tol2 = tol * tol;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1e-12;
    let best = -1, bestD = 0;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i];
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x1 + t * dx - x, ey = y1 + t * dy - y, d = ex * ex + ey * ey;
      if (d > bestD) { bestD = d; best = i; }
    }
    if (bestD > tol2 && best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const ringArea = (ring) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]);
  return Math.abs(a / 2);
};

/** A label point for a region: the centroid of its biggest polygon (the API's own region position needs one call per region). */
function labelPoint(polys) {
  let best = null, bestArea = 0;
  for (const poly of polys) {
    const outer = poly[0];
    const area = ringArea(outer);
    if (area > bestArea) { bestArea = area; best = outer; }
  }
  if (!best || !best.length) return null;
  let sx = 0, sy = 0, sa = 0;
  for (let i = 0, j = best.length - 1; i < best.length; j = i++) {
    const cross = best[j][0] * best[i][1] - best[i][0] * best[j][1];
    sa += cross; sx += (best[j][0] + best[i][0]) * cross; sy += (best[j][1] + best[i][1]) * cross;
  }
  if (Math.abs(sa) < 1e-12) return [best[0][0], best[0][1]];
  return [sx / (3 * sa), sy / (3 * sa)];
}

async function partMap() {
  console.log("map: world state, country names, ownership history, geometry");
  const world = await api("/regions", "map_world");
  const countryRows = list(await api("/countries", "countries"), "countries");
  const worldRegions = list(world, "regions").filter((r) => r?.id && !String(r.id).startsWith("aq-"));
  const worldCountries = list(world, "countries");
  const schemeOf = new Map(worldCountries.map((c) => [c.id, c.scheme ?? null]));
  const rowOf = new Map(countryRows.map((c) => [c.id, c]));

  const events = [];
  let cursor = null;
  for (let page = 0; page < 400; page++) {
    if (overBudget()) { console.log(`  history paused after ${events.length} events; run the same command again.`); return false; }
    const query = `/history?type=ownership${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const res = await api(query, `map_history_${cursor ? key(cursor).slice(0, 40) : "page0"}`);
    for (const item of list(res, "items")) events.push(item);
    cursor = res.nextCursor ?? null;
    if (!cursor) break;
  }
  events.reverse();
  if (!events.length) throw new Error("no ownership history returned");

  const geometry = await asset(`/map/regions.geojson?v=${MAP_VERSION}`, "map_regions_geojson");
  const shapes = new Map();
  for (const feature of list(geometry, "features")) {
    const id = feature?.properties?.id;
    if (!id || String(id).startsWith("aq-")) continue;
    const g = feature.geometry ?? {};
    const polys = g.type === "MultiPolygon" ? g.coordinates : g.type === "Polygon" ? [g.coordinates] : [];
    if (!polys.length) continue;
    const thinned = polys.map((poly) => poly.map((ring) => {
      const out = thin(ring, MAP_TOLERANCE);
      return out.length >= 4 ? out : ring.filter((_, i) => i % Math.ceil(ring.length / 4) === 0).slice(0, 4);
    }).filter((ring) => ring.length >= 4)).filter((poly) => poly.length);
    if (!thinned.length) continue;
    shapes.set(id, { id, name: feature.properties?.name ?? null, polys: thinned, label: labelPoint(thinned) });
  }

  const regionIds = worldRegions.map((r) => r.id).filter((id) => shapes.has(id));
  const regionIndex = new Map(regionIds.map((id, i) => [id, i]));
  const countryIds = [...new Set([...regionIds.map((id) => worldRegions.find((r) => r.id === id).coreCountryId), ...events.map((e) => (e.countryIds ?? [])[0]), ...events.map((e) => (e.countryIds ?? [])[1])].filter(Boolean))].sort();
  const countryIndex = new Map(countryIds.map((id, i) => [id, i]));

  const start = regionIds.map((id) => {
    const region = worldRegions.find((r) => r.id === id);
    const core = region?.coreCountryId ?? region?.countryId;
    return countryIndex.has(core) ? countryIndex.get(core) : 0;
  });

  const dayKeys = [...new Set(events.map((e) => String(e.at).slice(0, 10)))].sort();
  const today = new Date().toISOString().slice(0, 10);
  if (dayKeys[dayKeys.length - 1] < today) dayKeys.push(today);
  const dayIndex = new Map(dayKeys.map((d, i) => [d, i]));

  const compact = [];
  for (const e of events) {
    const r = regionIndex.get(e.regionId);
    const from = countryIndex.get((e.countryIds ?? [])[1]);
    const to = countryIndex.get((e.countryIds ?? [])[0]);
    const d = dayIndex.get(String(e.at).slice(0, 10));
    if (r === undefined || from === undefined || to === undefined || d === undefined) continue;
    const battle = /\/war\/battle\/([A-Za-z0-9_-]+)/.exec(e.link ?? "")?.[1] ?? null;
    compact.push([d, r, from, to, battle]);
  }

  write("map.json", {
    generatedAt: new Date().toISOString(),
    source: "Age of Nations public API",
    attribution: geometry.attribution ?? "Boundaries: geoBoundaries CGAZ ADM1 (CC BY 4.0)",
    countries: countryIds.map((id) => ({
      id,
      name: rowOf.get(id)?.name ?? id.toUpperCase(),
      scheme: schemeOf.get(id) ?? null,
      capital: rowOf.get(id)?.capitalRegionId ?? null,
    })),
    regions: regionIds.map((id) => ({ id, name: shapes.get(id).name, label: shapes.get(id).label })),
    days: dayKeys,
    start,
    events: compact,
  });

  // The map is drawn from SVG path strings built here, so the page ships strings instead of raw coordinates
  // and the browser never reprojects anything: one request, cached, and the slider only recolours paths.
  const project = (lon, lat) => {
    const clamp = Math.max(-85, Math.min(85, lat));
    const y = Math.log(Math.tan(Math.PI / 4 + (clamp * Math.PI) / 360));
    return [((lon + 180) / 360) * MAP_W, ((MAP_MAX_Y - y) / (MAP_MAX_Y - MAP_MIN_Y)) * MAP_H];
  };
  const paths = regionIds.map((id) => {
    const shape = shapes.get(id);
    const parts = [];
    for (const poly of shape.polys) for (const ring of poly) {
      const pts = ring.map(([lon, lat]) => project(lon, lat).map((v) => Math.round(v * 10) / 10));
      if (pts.length < 3) continue;
      parts.push(`M${pts.map(([x, y]) => `${x} ${y}`).join("L")}Z`);
    }
    const label = shape.label ? project(shape.label[0], shape.label[1]).map((v) => Math.round(v * 10) / 10) : null;
    // Bounding box in map units, so the page can hide region names that are too small to read at the current zoom.
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const poly of shape.polys) for (const ring of poly) for (const [lon, lat] of ring) {
      const [x, y] = project(lon, lat);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const bbox = Number.isFinite(x0) ? [Math.round(x0 * 10) / 10, Math.round(y0 * 10) / 10, Math.round(x1 * 10) / 10, Math.round(y1 * 10) / 10] : null;
    return [id, parts.join(""), label, bbox];
  });

  write("map-paths.json", {
    generatedAt: new Date().toISOString(),
    attribution: geometry.attribution ?? "Boundaries: geoBoundaries CGAZ ADM1 (CC BY 4.0)",
    width: MAP_W,
    height: MAP_H,
    regions: paths,
  });

  console.log(`  ${regionIds.length} regions, ${countryIds.length} countries, ${compact.length} ownership changes, ${dayKeys.length} days`);
  return true;
}

// -------------------------------------------------------------------- main

const parts = PART === "all" ? ["countries", "records", "market", "companies", "map"] : [PART];
const done = [];
for (const part of parts) {
  const run = { countries: partCountries, records: partRecords, market: partMarket, companies: partCompanies, citizens: partCitizens, map: partMap }[part];
  if (!run) { console.error(`Unknown part: ${part}`); process.exit(2); }
  const finished = await run();
  if (finished) done.push(part);
  if (overBudget()) break;
}
console.log(`\n${requests} requests, ${cacheHits} cache hits, ${Math.round((Date.now() - started) / 1000)}s. Done: ${done.join(", ") || "nothing"}.`);
if (done.length !== parts.length) {
  console.log("Some parts are unfinished: run the same command again to continue.");
  process.exitCode = 3;
}
