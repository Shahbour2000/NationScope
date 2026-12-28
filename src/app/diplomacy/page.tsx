import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CountryBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDateTime } from "@/lib/format";
import { getCountriesSnapshot, type SnapCountry } from "@/lib/data/snapshots";

export const metadata = { title: "Diplomacy map" };

type Kind = "alliance" | "pact" | "pactSuspended" | "truce" | "war" | "enemy" | "protectorate";

const COLORS: Record<Kind, string> = {
  alliance: "#19c8ff",
  pact: "#3ddc97",
  pactSuspended: "#3ddc97",
  truce: "#e3b341",
  war: "#ff5d5d",
  enemy: "#e05bff",
  protectorate: "#8b7cff",
};
const DASH: Record<Kind, string | undefined> = {
  alliance: undefined, pact: undefined, pactSuspended: "3 4", truce: "7 5", war: undefined, enemy: "1 4", protectorate: "10 4",
};

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

interface Edge { id: string; kind: Kind; detail?: string }

/** Every relation of one country, de-duplicated, strongest first. */
function relationsOf(id: string, countries: Record<string, SnapCountry>, alliances: { id: string; members: string[] }[]): Edge[] {
  const c = countries[id];
  if (!c) return [];
  const out = new Map<string, Edge>();
  const add = (other: string, kind: Kind, detail?: string) => {
    if (!other || other === id || !countries[other]) return;
    if (!out.has(other)) out.set(other, { id: other, kind, detail });
  };
  if (c.alliance) {
    const bloc = alliances.find((a) => a.id === c.alliance?.id);
    for (const m of bloc?.members ?? []) add(m, "alliance", c.alliance.name);
  }
  for (const p of c.pacts) add(p.otherCountryId, p.status === "active" ? "pact" : "pactSuspended");
  for (const n of c.nonAggression) add(n.otherCountryId, "truce");
  for (const w of c.wars) add(w.otherCountryId, "war");
  if (c.enemy) add(c.enemy.countryId, "enemy");
  for (const p of c.protects) add(p.countryId, "protectorate");
  if (c.protectorId) add(c.protectorId, "protectorate");
  return [...out.values()];
}

export default async function DiplomacyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [snapshot, locale] = await Promise.all([getCountriesSnapshot(), getLocale()]);
  const m = STATS[locale].diplomacy;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);

  const countries = snapshot?.countries ?? {};
  const alliances = snapshot?.alliances ?? [];
  const all = Object.values(countries).sort((a, b) => a.name.localeCompare(b.name));
  const id = param(sp, "c") ?? "eg";
  const country = countries[id] ?? null;
  const edges = snapshot ? relationsOf(id, countries, alliances) : [];

  const counts = edges.reduce<Record<string, number>>((acc, e) => { acc[e.kind] = (acc[e.kind] ?? 0) + 1; return acc; }, {});
  const activeWars = snapshot ? snapshot.wars.filter((w) => w.status === "active") : [];
  const kinds: Kind[] = ["alliance", "pact", "pactSuspended", "truce", "war", "enemy", "protectorate"];

  const size = 620;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 232;
  const nodes = edges.map((e, i) => {
    const angle = (2 * Math.PI * i) / Math.max(1, edges.length) - Math.PI / 2;
    return { ...e, x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle), angle };
  });

  const select = (
    <form method="get" className="filterbar" style={{ alignItems: "end" }}>
      <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
        <span className="muted" style={{ fontSize: "0.8rem" }}>{m.pick}</span>
        <select name="c" defaultValue={id} style={{ minBlockSize: "2.6rem" }}>
          {all.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <button type="submit" className="btn">{m.show}</button>
    </form>
  );

  return (
    <>
      <div className="page-head"><h1><Icon name="globe" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>

      {!snapshot ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          {select}

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBlock: "0.9rem" }} aria-label={m.legend}>
            {kinds.map((k) => (
              <span key={k} className="badge" style={{ borderColor: COLORS[k], color: COLORS[k] }}>
                <svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" stroke={COLORS[k]} strokeWidth="2" strokeDasharray={DASH[k]} /></svg>
                {" "}{m[k]}{counts[k] ? ` · ${counts[k]}` : ""}
              </span>
            ))}
          </div>

          <div className="grid-2" style={{ gap: "1rem", alignItems: "start" }}>
            <div style={{ maxInlineSize: "38rem" }}>
              <svg viewBox={`0 0 ${size} ${size}`} width="100%" role="img" aria-label={`${m.title}: ${country?.name ?? id}`} style={{ overflow: "visible" }}>
                {nodes.map((n) => (
                  <line key={n.id} x1={cx} y1={cy} x2={n.x} y2={n.y} stroke={COLORS[n.kind]} strokeWidth={n.kind === "war" || n.kind === "enemy" ? 2 : 1.4} strokeDasharray={DASH[n.kind]} opacity={0.85} />
                ))}
                <circle cx={cx} cy={cy} r={44} fill="rgba(25,200,255,0.10)" stroke={COLORS.alliance} strokeWidth="1.5" />
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill="#e7edf7" fontSize="13" fontWeight="600">{country?.name ?? id}</text>
                {nodes.map((n) => (
                  <g key={`n-${n.id}`}>
                    <circle cx={n.x} cy={n.y} r={5} fill={COLORS[n.kind]} />
                    <text x={n.x + (Math.cos(n.angle) >= 0 ? 10 : -10)} y={n.y + 4} textAnchor={Math.cos(n.angle) >= 0 ? "start" : "end"} fill="#9fabc4" fontSize="11">
                      {countries[n.id]?.name ?? n.id}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div>
              <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.relations}</h2>
              <div className="tablewrap">
                <table className="table">
                  <tbody>
                    {kinds.map((k) => {
                      const rows = edges.filter((e) => e.kind === k);
                      if (rows.length === 0) return null;
                      return (
                        <tr key={k}>
                          <th scope="row" style={{ color: COLORS[k], fontWeight: 600, whiteSpace: "nowrap" }}>{m[k]}</th>
                          <td>
                            <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "0.35rem" }}>
                              {rows.map((e) => <CountryBadge key={e.id} id={e.id} d={d} />)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {edges.length === 0 ? <tr><td>{m.none}</td></tr> : null}
                  </tbody>
                </table>
              </div>
              {country ? (
                <p className="note">
                  {m.counts} {nf.format(edges.length)} {m.partners} · {country.alliance ? <Link href={`/alliances/${encodeURIComponent(country.alliance.id)}`}>{country.alliance.name}</Link> : m.noAllies}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid-2" style={{ gap: "1rem", marginBlockStart: "1.4rem" }}>
            <section>
              <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.allWars} · {nf.format(activeWars.length)}</h2>
              <div className="tablewrap">
                <table className="table">
                  <tbody>
                    {activeWars.slice(0, 12).map((w) => (
                      <tr key={w.id}>
                        <td><CountryBadge id={w.countryA} d={d} /></td>
                        <td className="muted" style={{ fontSize: "0.8rem" }}>vs</td>
                        <td><CountryBadge id={w.countryB} d={d} /></td>
                        <td className="num muted" style={{ fontSize: "0.8rem" }}>{w.finishedBattles}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.allAlliances} · {nf.format(alliances.filter((a) => a.status === "active").length)}</h2>
              <div className="tablewrap">
                <table className="table">
                  <tbody>
                    {alliances.filter((a) => a.status === "active").slice(0, 12).map((a) => (
                      <tr key={a.id}>
                        <td><Link href={`/alliances/${encodeURIComponent(a.id)}`}>{a.name}</Link></td>
                        <td className="num">{nf.format(a.memberCount)}</td>
                        <td className="num muted" style={{ fontSize: "0.8rem" }}>{a.damageBonusPercent !== null ? `+${a.damageBonusPercent}%` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <p className="note">{m.note}</p>
          <p className="provenance">
            {m.snapshot} <time dateTime={snapshot.generatedAt}>{formatDateTime(snapshot.generatedAt, d.nl, "UTC") ?? snapshot.generatedAt}</time>
          </p>
        </>
      )}
    </>
  );
}
