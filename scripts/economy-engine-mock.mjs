// Offline test aid for the Economy Engine page. SYNTHETIC extras on top of scripts/mock-api.mjs (which serves real captured responses):
//   /players/by-name/*  -> a made-up profile (skills from the hand-transcribed fixture), id usr_mockeng
//   /search?q= -> a made-up player list with SUBSTRING matching, to test the autocomplete UI only (the real game's partial matching is NOT verified). Special queries: "ratelimit" -> 429, "boom" -> 500, "slow" -> 3 s delay, "none" -> empty.
//   /players/{id} -> the made-up profile for that id
//   /market/{item}/orders -> a made-up two-level book around the real best bid/ask (orders were never captured)
//   /market/{item}/history -> a made-up 7-day series around the real last price (the real shape was never captured)
// Usage: node scripts/mock-api.mjs 4060 & node scripts/economy-engine-mock.mjs 4061 ; AOW_MAIN_API_ORIGIN=http://127.0.0.1:4061 npm start
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "real");
const skills = JSON.parse(fs.readFileSync(path.join(dir, "player-skills.json"), "utf8")).skills;
const market = JSON.parse(fs.readFileSync(path.join(dir, "market.json"), "utf8"));
const upstream = "http://127.0.0.1:4060", port = Number(process.argv[2] ?? 4061);
http.createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  const u = req.url.split("?")[0].replace("/api/v1", "");
  const sq = /^\/search$/.exec(u);
  if (sq) {
    const q = decodeURIComponent((req.url.split("q=")[1] ?? "").split("&")[0]); const lq = q.toLowerCase(); res.setHeader("x-mock", "synthetic");
    if (lq === "ratelimit") { res.statusCode = 429; res.setHeader("retry-after", "2"); return res.end("{}"); }
    if (lq === "boom") { res.statusCode = 500; return res.end("{}"); }
    if (lq === "slow") await new Promise((r) => setTimeout(r, 3000));
    const all = [["usr_mockeng", "AbuDujana", 20, "eg"], ["usr_m2", "AbuDujana2", 11, "eg"], ["usr_m3", "Abu Bakr", 33, "sa"], ["usr_m4", "Zed", 22, "eg"], ["usr_m5", "ZedTwo", 5, "fr"], ["usr_m6", "أبو دجانة", 14, "eg"]];
    const players = lq === "none" ? [] : all.filter(([, n]) => n.toLowerCase().includes(lq)).map(([id, username, level, countryId]) => ({ id, username, level, countryId, avatarUrl: null }));
    return res.end(JSON.stringify({ players, countries: [], alliances: [], units: [] }));
  }
  const pm = /^\/players\/(usr_[A-Za-z0-9_]+)$/.exec(u);
  if (pm) { res.setHeader("x-mock", "synthetic"); return res.end(JSON.stringify({ id: pm[1], username: "Zed", countryId: "eg", regionId: "eg-center", level: 22, skills })); }
  const bn = /^\/players\/by-name\/(.+)$/.exec(u);
  if (bn) { res.setHeader("x-mock", "synthetic"); const name = decodeURIComponent(bn[1]); if (name.toLowerCase() === "nobody") { res.statusCode = 404; return res.end('{"error":"not found"}'); } return res.end(JSON.stringify({ id: "usr_mockeng", username: name, countryId: "eg", regionId: "eg-center", level: 22, skills })); }
  const om = /^\/market\/([A-Za-z0-9_-]+)\/orders$/.exec(u);
  if (om) {
    const r = market.find((x) => x.itemCode === om[1]); res.setHeader("x-mock", "synthetic");
    if (!r) { res.statusCode = 404; return res.end("{}"); }
    const bid = BigInt(r.bestBid ?? "0"), ask = BigInt(r.bestAsk ?? "0");
    return res.end(JSON.stringify({ buys: bid > 0n ? [{ price: String(bid), qty: r.bidQty ?? 0 }, { price: String(bid * 9n / 10n), qty: 500 }] : [], sells: ask > 0n ? [{ price: String(ask), qty: r.askQty ?? 0 }] : [] }));
  }
  const hm = /^\/market\/([A-Za-z0-9_-]+)\/history$/.exec(u);
  if (hm) {
    const r = market.find((x) => x.itemCode === hm[1]); res.setHeader("x-mock", "synthetic");
    if (!r || !r.last) { res.statusCode = 404; return res.end("{}"); }
    const base = Number(r.last), now = Date.now();
    return res.end(JSON.stringify({ points: Array.from({ length: 56 }, (_, k) => ({ time: new Date(now - (55 - k) * 3 * 3600e3).toISOString(), price: String(Math.round(base * (1 + 0.08 * Math.sin(k / 6)))), volume: 20 + (k % 9) })) }));
  }
  try { const r = await fetch(upstream + req.url); res.statusCode = r.status; return res.end(await r.text()); } catch { res.statusCode = 502; return res.end("{}"); }
}).listen(port, "127.0.0.1", () => console.log(`economy-engine mock on ${port}`));
