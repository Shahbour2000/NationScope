// Real-browser check of /economy/engine (English desktop, English tablet, Arabic phone). Needs: npm i --no-save puppeteer-core @sparticuz/chromium
// Offline demo: node scripts/mock-api.mjs 4060 & node scripts/economy-engine-mock.mjs 4061 & AOW_MAIN_API_ORIGIN=http://127.0.0.1:4061 npm start -- -p 3150
//   BASE=http://localhost:3150 node scripts/economy-engine-browser-check.mjs        (exit code 1 when a check fails)
// The mock's /search is SYNTHETIC (substring matching): these checks test the autocomplete UI, not the game's real search.
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
const BASE = process.env.BASE ?? "http://localhost:3150";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const L = {
  en: { empty: "No players found", rate: "limiting requests", loss: /Losing/, main: "Main reason", todo: "What to do", reset: "Reset what-if", more: /More options/, details: /Market · Details|Market/, all: /All products/ },
  ar: { empty: "لا يوجد لاعبون", rate: "تحدّ من الطلبات", loss: /خسارة/, main: "السبب الرئيسي", todo: "ماذا تفعل", reset: "أعد ضبط التجربة", more: /خيارات أكثر/, details: /السوق/, all: /كل المنتجات/ },
};
const b = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: "shell" });
const report = []; let failed = 0;
const setVal = (p, sel, val, proto = "HTMLInputElement") => p.evaluate((sel, val, proto) => { const el = document.querySelector(sel); if (!el) throw new Error("missing element " + sel + " :: tab=" + document.querySelector("[role=tab][aria-selected=true]")?.innerText + " :: " + location.href + " :: " + (document.querySelector("main")?.innerText ?? "NO MAIN").slice(0, 500).replace(/\n/g, " / ")); Object.getOwnPropertyDescriptor(window[proto].prototype, "value").set.call(el, val); el.dispatchEvent(new Event(proto === "HTMLSelectElement" ? "change" : "input", { bubbles: true })); }, sel, val, proto);
for (const [loc, w, h] of [["en", 1280, 900], ["en", 768, 1024], ["ar", 390, 844]]) {
  const T = L[loc]; const p = await b.newPage(); await p.setViewport({ width: w, height: h, isMobile: w < 600, hasTouch: w < 600 });
  await p.setCookie({ name: "ns_locale", value: loc, domain: new URL(BASE).hostname, path: "/" });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  p.on("console", (m) => m.type() === "error" && !/ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|status of (429|500|502|504)/.test(m.text()) && errs.push(m.text()));
  let searchReqs = 0; p.on("request", (r) => { if (r.url().includes("/api/economy/players")) searchReqs++; });
  const q = (fn, ...a) => p.evaluate(fn, ...a); const c = {};
  const text = () => q(() => document.body.innerText);
  const type = async (s, delay = 40, after = 900) => { await p.click("input[class*=pickerInput]"); await p.keyboard.down("Control"); await p.keyboard.press("KeyA"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace"); for (const ch of s) { await p.keyboard.type(ch); await wait(delay); } await wait(after); };
  const settle = (ms = 12000) => p.waitForFunction(() => !/Searching…|جارٍ البحث/.test(document.querySelector("[class*=dropdown]")?.innerText ?? ""), { timeout: ms }).catch(() => {});
  const opts = () => q(() => [...document.querySelectorAll("[role=option]")].map((x) => x.innerText.replace(/\s+/g, " ")));

  // ---- autocomplete ----
  await p.goto(`${BASE}/economy/engine`, { waitUntil: "networkidle0" }); await wait(500);
  c.pickerShownFirst = await q(() => !!document.querySelector("input[class*=pickerInput]"));
  c.noRequestUnderMinLength = await (async () => { await type("z"); await wait(600); return searchReqs === 0; })();
  searchReqs = 0; await type("zed"); await wait(900);
  c.debounced = searchReqs === 1;
  const o1 = await opts(); c.partialMultiple = o1.length >= 2 && o1.some((x) => x.startsWith("Zed ")) && o1.some((x) => x.includes("ZedTwo"));
  c.optionShowsLevelAndCountry = o1.some((x) => /22/.test(x) && /eg|Egypt|مصر/i.test(x));
  await p.keyboard.press("ArrowDown"); c.activeDescendant = await q(() => !!document.querySelector("input[class*=pickerInput]").getAttribute("aria-activedescendant"));
  await p.keyboard.press("Escape"); await wait(100); c.escapeCloses = (await q(() => document.querySelectorAll("[role=option]").length)) === 0;
  await type("none"); await settle(); c.emptyMessage = (await text()).includes(T.empty);
  await type("ratelimit", 40, 100); await settle(); c.rateLimitNotEmpty = (await text()).includes(T.rate) && !(await text()).includes(T.empty);
  await type("boom", 40, 100); await settle(); c.errorHasRetry = (await q(() => !!document.querySelector("[role=alert] button"))) && !(await text()).includes(T.empty);
  await type("slow"); await wait(500); await type("zed", 20); await wait(1200); await wait(3000); const o2 = await opts(); c.outdatedAnswerIgnored = o2.length >= 2 && !o2.some((x) => /No players|slow/i.test(x));
  if (loc === "ar") { await wait(5500); await type("أبو"); await settle(); await wait(900); c.arabicSearch = (await opts()).some((x) => x.includes("أبو دجانة")); }
  await type("zed"); await wait(900); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter");
  await p.waitForFunction(() => location.search.includes("pid="), { timeout: 8000 }).catch(() => {}); await p.waitForFunction(() => /Losing|Earning|خسارة|ربح|No production|لا إنتاج/.test(document.body.innerText), { timeout: 12000 }).catch(() => {}); await wait(300);
  c.selectedByKeyboard = (await q(() => location.search)).includes("pid=usr_m4");
  c.pickedShown = await q(() => !!document.querySelector("[class*=picked]"));

  // ---- companies and loss explanation ----
  c.companyCards = (await q(() => document.querySelectorAll("[class*=cards] > button").length)) >= 1;
  c.cardsHaveReasonLine = await q(() => [...document.querySelectorAll("[class*=cards] > button")].every((x) => x.innerText.split("\n").length >= 3));
  const t0 = await text(); c.verdictLoss = T.loss.test(t0) && t0.toLowerCase().includes(T.main.toLowerCase()) && t0.toLowerCase().includes(T.todo.toLowerCase());
  c.flowChart = (await q(() => [...document.querySelectorAll("[role=img]")].filter((x) => x.getAttribute("aria-label")?.includes(",")).length)) >= 1;
  c.actionButtons = (await q(() => document.querySelectorAll("[class*=actionItem] button").length)) >= 1;
  const now = () => q(() => [...document.querySelectorAll("p")].find((x) => /Profit\/day now|الربح\/يوم الآن/.test(x.innerText))?.innerText);
  const TRY = loc === "ar" ? "جرّبه" : "Try it", SEE = loc === "ar" ? "اعرض المنتج" : "See product";
  c.hasTryAction = (await q((l) => [...document.querySelectorAll("[class*=actionItem] button")].some((x) => x.innerText.trim() === l), TRY));
  const before = await now(); await q((l) => [...document.querySelectorAll("[class*=actionItem] button")].find((x) => x.innerText.trim() === l)?.click(), TRY); await wait(300);
  c.tryItChangesResult = before !== (await now()) && (await text()).includes(T.reset);
  await p.evaluate((label) => [...document.querySelectorAll("button")].find((x) => x.innerText.trim() === label)?.click(), T.reset); await wait(300);
  c.resetRestores = before === (await now());
  const snap = () => q(() => [...document.querySelectorAll("[class*=cards] > button")].map((x) => x.innerText).join("|"));
  c.seeProductSwitchesTab = await (async () => { const has = await q((l) => [...document.querySelectorAll("[class*=actionItem] button")].some((x) => x.innerText.trim() === l), SEE); if (!has) return true; await q((l) => [...document.querySelectorAll("[class*=actionItem] button")].find((x) => x.innerText.trim() === l).click(), SEE); await wait(300); const ok = (await q(() => document.querySelector("[role=tab][aria-selected=true]").innerText)).length > 0 && (await q(() => document.querySelectorAll("[class*=cards] > div").length)) >= 1; await q(() => document.querySelectorAll("[role=tab]")[0].click()); await wait(300); return ok; })();
  const s1 = await snap(); await setVal(p, "input[type=range][min='-50']", "80"); await wait(250); c.priceSliderChangesCards = s1 !== (await snap());
  await setVal(p, "input[type=range][min='-50']", "0"); await wait(150);
  await setVal(p, "input[type=range][max='30']", "5"); await wait(200); c.workersSliderWorks = (await snap()) !== s1;
  await q(() => { const d = [...document.querySelectorAll("details")].find((x) => /More options|خيارات أكثر/.test(x.querySelector("summary").textContent)); d.open = true; }); await wait(150);
  await setVal(p, "select", "patient", "HTMLSelectElement"); await wait(200); c.sellModeSwitch = (await q(() => document.querySelector("select").value)) === "patient";
  c.curveInAdvanced = (await q(() => [...document.querySelectorAll("svg[role=img]")].filter((x) => !x.getAttribute("aria-label")?.includes(",")).length)) >= 1;
  await q(() => [...document.querySelectorAll("details")].find((x) => /Market|السوق/.test(x.querySelector("summary").textContent)).setAttribute("open", "")); await wait(100);
  c.detailsTable = (await q(() => document.querySelectorAll("table").length)) >= 1;
  c.overflowMine = !(await q(() => document.documentElement.scrollWidth > innerWidth + 1));
  if (w === 1280 && loc === "en") await p.screenshot({ path: "/tmp/engine-en-mine.png", fullPage: true });

  // ---- products ----
  await q(() => document.querySelectorAll("[role=tab]")[1].click()); await wait(400);
  const names = () => q(() => [...document.querySelectorAll("[class*=cards] > div strong")].map((x) => x.textContent).join(","));
  const all = await names(); c.opportunityCards = (await q(() => document.querySelectorAll("[class*=cards] > div").length)) === 6;
  c.statusChips = (await q(() => document.querySelectorAll("[class*=cards] > div [class*=chip]").length)) >= 6;
  await q(() => document.querySelectorAll("button[class*=pill]")[1].click()); await wait(200); const raw = await names();
  await q(() => document.querySelectorAll("button[class*=pill]")[2].click()); await wait(200); const made = await names();
  c.filtersChangeList = all !== raw && raw !== made;
  await q(() => document.querySelectorAll("button[class*=pill]")[0].click()); await q(() => document.querySelectorAll("button[class*=pill]")[3].click()); await wait(200); c.hideThinKeepsResults = (await names()).length > 0;
  await q((re) => [...document.querySelectorAll("details")].find((x) => new RegExp(re).test(x.querySelector("summary").textContent)).setAttribute("open", ""), T.all.source); await wait(100);
  c.productTable = (await q(() => document.querySelectorAll("table tbody tr").length)) > 5;

  // ---- global ----
  c.dirOk = (await q(() => document.documentElement.dir)) === (loc === "ar" ? "rtl" : "ltr");
  c.noJsErrors = errs.length === 0;
  await wait(1500);
  c.noBrokenImages = (await q(() => [...document.querySelectorAll("img")].filter((i) => i.complete && i.naturalWidth === 0).length)) === 0;
  c.overflowOpp = !(await q(() => document.documentElement.scrollWidth > innerWidth + 1));
  c.noTinyText = (await q(() => [...document.querySelectorAll("main *")].filter((e) => !e.children.length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length)) === 0;
  c.tapTargets = (await q(() => [...document.querySelectorAll("main button, main select, main input:not([type=range])")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 32; }).length)) === 0;
  await p.screenshot({ path: `/tmp/engine-${loc}-${w}.png`, fullPage: true });
  const bad = Object.entries(c).filter(([, v]) => typeof v === "boolean" && !v).map(([k]) => k); failed += bad.length;
  report.push({ loc, w, failedChecks: bad, errs, passed: Object.values(c).filter((v) => v === true).length });
}
console.log(JSON.stringify(report, null, 1)); await b.close(); process.exit(failed ? 1 : 0);
