"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flagSrc } from "@/lib/flags";
import type { MapSnapshot } from "@/lib/data/history-map";
import { dim, gameColor } from "./palette";
import s from "./map.module.css";

type Anchor = [number, number] | null;
type Box = [number, number, number, number] | null;
/** [id, svg path, label anchor, bounding box] — built by scripts/snapshot.mjs --part=map. */
interface PathFile { width: number; height: number; attribution?: string; regions: [string, string, Anchor, Box][] }

export interface MapStrings {
  play: string; pause: string; day: string; moved: string; movedNone: string;
  heldBy: string; changed: string; battle: string; openRegion: string; openBattle: string;
  loading: string; failed: string; zoomIn: string; zoomOut: string; reset: string; close: string;
  tip: string; holders: string; regions: string; noEvent: string; fullscreen: string; exitFull: string;
}

interface View { k: number; x: number; y: number }

const NS = "http://www.w3.org/2000/svg";
const MIN_K = 1;
const MAX_K = 14;

const clampView = (v: View, g: PathFile): View => {
  if (v.k <= MIN_K) return { k: 1, x: 0, y: 0 };
  return {
    k: v.k,
    x: Math.min(0, Math.max(g.width - g.width * v.k, v.x)),
    y: Math.min(0, Math.max(g.height - g.height * v.k, v.y)),
  };
};

const zoomAround = (v: View, factor: number, sx: number, sy: number, g: PathFile): View => {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
  if (k === v.k) return v;
  return clampView({ k, x: sx - (sx - v.x) * (k / v.k), y: sy - (sy - v.y) * (k / v.k) }, g);
};

export function MapTimeline({ data, pathsUrl, t, locale }: { data: MapSnapshot; pathsUrl: string; t: MapStrings; locale: string }) {
  const [geom, setGeom] = useState<PathFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(Math.max(0, data.days.length - 1));
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [pick, setPick] = useState<{ region: number; x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const mapRef = useRef<SVGGElement | null>(null);
  const regionRef = useRef<SVGGElement | null>(null);
  const labelRef = useRef<SVGGElement | null>(null);
  const nameRef = useRef<SVGGElement | null>(null);
  const pathByRegion = useRef<(SVGPathElement | null)[]>([]);
  /** Country label nodes, built once and reused so a day change never rebuilds or reloads a flag. */
  const labelEls = useRef(new Map<number, SVGGElement>());
  /** Region borders as one merged path: one element to paint instead of 736 strokes. */
  const borderRef = useRef<SVGPathElement | null>(null);

  /** Screen point to map units. Uses the SVG's own matrix, so it stays right when the view is letterboxed (fullscreen). */
  const toUser = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const mapped = point.matrixTransform(matrix.inverse());
    return { x: mapped.x, y: mapped.y };
  }, []);

  const regionIndex = useMemo(() => new Map(data.regions.map((r, i) => [r.id, i])), [data.regions]);
  const fills = useMemo(() => data.countries.map((c) => dim(gameColor(c.scheme))), [data.countries]);
  const capitalIndex = useMemo(
    () => data.countries.map((c) => (c.capital ? regionIndex.get(c.capital) ?? -1 : -1)),
    [data.countries, regionIndex],
  );

  /** The holder of every region on every day, replayed once from the change log. */
  const { frames, byDay, byRegion } = useMemo(() => {
    const byDay = new Map<number, typeof data.events>();
    for (const e of data.events) {
      const list = byDay.get(e[0]);
      if (list) list.push(e); else byDay.set(e[0], [e]);
    }
    const byRegion = new Map<number, typeof data.events>();
    for (const e of data.events) {
      const list = byRegion.get(e[1]);
      if (list) list.push(e); else byRegion.set(e[1], [e]);
    }
    const current = Uint8Array.from(data.start);
    const frames: Uint8Array[] = [];
    for (let d = 0; d < data.days.length; d++) {
      for (const e of byDay.get(d) ?? []) current[e[1]] = e[3];
      frames.push(current.slice());
    }
    return { frames, byDay, byRegion };
  }, [data]);

  /** Label anchors in map units. They ship with the paths (already projected), not with the timeline. */
  const labelPoints = useMemo(() => {
    const out: Anchor[] = new Array(data.regions.length).fill(null);
    if (!geom) return out;
    for (const [id, , label] of geom.regions) {
      const idx = regionIndex.get(id);
      if (idx !== undefined) out[idx] = label;
    }
    return out;
  }, [geom, regionIndex, data.regions.length]);

  const paint = useCallback((d: number) => {
    const frame = frames[d];
    const els = pathByRegion.current;
    if (!frame) return;
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (!el) continue;
      const holder = frame[i];
      el.style.fill = (holder === undefined ? undefined : fills[holder]) ?? "#16202f";
    }
  }, [frames, fills]);
  const paintRef = useRef(paint);
  paintRef.current = paint;

  useEffect(() => {
    let alive = true;
    fetch(pathsUrl)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((file: PathFile) => { if (alive && Array.isArray(file?.regions)) setGeom(file); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [pathsUrl]);

  // Outlines are created once, straight into the DOM: 736 nodes the slider only recolours.
  useEffect(() => {
    const layer = regionRef.current;
    if (!geom || !layer) return;
    layer.textContent = "";
    const els: (SVGPathElement | null)[] = new Array(data.regions.length).fill(null);
    const frag = document.createDocumentFragment();
    for (const [id, d] of geom.regions) {
      const idx = regionIndex.get(id);
      if (idx === undefined || !d) continue;
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.style.fill = "#16202f";

      path.dataset.region = String(idx);
      frag.appendChild(path);
      els[idx] = path;
    }
    const borders = document.createElementNS(NS, "path");
    borders.setAttribute("d", geom.regions.map(([, d]) => d).join(""));
    borders.setAttribute("fill", "none");
    borders.setAttribute("stroke", "#050a11");
    borders.setAttribute("stroke-width", "0.3");
    borders.setAttribute("pointer-events", "none");
    frag.appendChild(borders);
    layer.appendChild(frag);
    borderRef.current = borders;
    pathByRegion.current = els;
    paintRef.current(day);
  }, [geom, regionIndex, data.regions.length, day]);

  useEffect(() => { paint(day); }, [day, paint]);

  useEffect(() => {
    mapRef.current?.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
  }, [view]);

  // One flag + name per country, at its capital when it still holds it, otherwise at its first region.
  // Labels are placed biggest first and pushed down when they would collide, the way the game does it.
  useEffect(() => {
    const layer = labelRef.current;
    if (!layer || !geom) return;
    const frame = frames[day];
    if (!frame) return;
    const need = view.k < 1.35 ? 10 : view.k < 2 ? 7 : view.k < 2.6 ? 4 : view.k < 3.6 ? 2 : 1;
    const counts = new Map<number, number>();
    const first = new Map<number, number>();
    for (let r = 0; r < frame.length; r++) {
      const c = frame[r];
      if (c === undefined) continue;
      counts.set(c, (counts.get(c) ?? 0) + 1);
      if (!first.has(c)) first.set(c, r);
    }
    const candidates: { c: number; n: number; point: [number, number] }[] = [];
    for (const [c, n] of counts) {
      if (n < need) continue;
      const cap = capitalIndex[c];
      const anchor = cap !== undefined && cap >= 0 && frame[cap] === c ? cap : first.get(c);
      const point = anchor === undefined ? null : labelPoints[anchor];
      if (point) candidates.push({ c, n, point });
    }
    candidates.sort((a, b) => b.n - a.n);

    const box = svgRef.current?.getBoundingClientRect();
    const unit = box && box.width > 0 ? geom.width / box.width / view.k : 1; // one screen pixel in map units
    const placed: [number, number][] = [];
    const scale = 1 / view.k;
    const cache = labelEls.current;
    const used = new Set<number>();

    for (const { c, point } of candidates) {
      let y = point[1];
      for (let push = 1; push < 9 && placed.some(([px, py]) => Math.abs(px - point[0]) * unit < 78 && Math.abs(py - y) * unit < 16); push++) {
        y = point[1] + push * 15 * unit;
      }
      placed.push([point[0], y]);
      const country = data.countries[c];
      if (!country) continue;
      used.add(c);
      let group = cache.get(c);
      if (!group) {
        group = document.createElementNS(NS, "g");
        const src = flagSrc(country.id);
        if (src) {
          const img = document.createElementNS(NS, "image");
          img.setAttribute("href", src);
          img.setAttribute("preserveAspectRatio", "none");
          group.appendChild(img);
        }
        const text = document.createElementNS(NS, "text");
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("fill", "#f2f6ff");
        text.setAttribute("stroke", "rgba(4,8,16,0.85)");
        text.setAttribute("paint-order", "stroke");
        text.setAttribute("pointer-events", "none");
        text.textContent = country.name;
        group.appendChild(text);
        cache.set(c, group);
        layer.appendChild(group);
      }
      group.setAttribute("transform", `translate(${point[0]} ${y})`);
      const img = group.firstElementChild as SVGImageElement | null;
      if (img && img.tagName === "image") {
        img.setAttribute("x", String(-8 * scale));
        img.setAttribute("y", String(-12 * scale));
        img.setAttribute("width", String(16 * scale));
        img.setAttribute("height", String(11 * scale));
      }
      const text = group.lastElementChild as SVGTextElement | null;
      if (text && text.tagName === "text") {
        text.setAttribute("y", String(8 * scale));
        text.setAttribute("font-size", String(8.5 * scale));
        text.setAttribute("stroke-width", String(2.2 * scale));
      }
    }
    for (const [c, group] of cache) {
      if (!used.has(c)) group.style.display = "none";
      else group.style.display = "";
    }
  }, [day, view.k, frames, data.countries, capitalIndex, labelPoints, geom]);

  // Region names arrive with the zoom: small, and they drop themselves rather than overlap.
  useEffect(() => {
    const layer = nameRef.current;
    if (!layer) return;
    const timer = window.setTimeout(() => {
      layer.textContent = "";
      if (!geom || view.k < 3.2) return;
      const scale = 1 / view.k;
      const fontSize = 5.6 * scale;
      const x0 = -view.x / view.k, x1 = (geom.width - view.x) / view.k;
      const y0 = -view.y / view.k, y1 = (geom.height - view.y) / view.k;
      const candidates: { id: string; name: string; cx: number; cy: number; width: number }[] = [];
      for (const [id, , , bbox] of geom.regions) {
        if (!bbox) continue;
        const width = (bbox[2] - bbox[0]) * view.k;
        if (width < 40) continue;
        const cx = (bbox[0] + bbox[2]) / 2, cy = (bbox[1] + bbox[3]) / 2;
        if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
        const idx = regionIndex.get(id);
        const name = idx === undefined ? null : data.regions[idx]?.name;
        if (!name) continue;
        candidates.push({ id, name, cx, cy, width });
      }
      candidates.sort((a, b) => b.width - a.width);
      const placed: { x: number; y: number; halfWidth: number }[] = [];
      let shown = 0;
      for (const candidate of candidates) {
        if (shown >= 90) break;
        const halfWidth = (candidate.name.length * fontSize * 0.29);
        const clash = placed.some((other) => Math.abs(other.x - candidate.cx) < other.halfWidth + halfWidth && Math.abs(other.y - candidate.cy) < fontSize * 1.35);
        if (clash) continue;
        placed.push({ x: candidate.cx, y: candidate.cy, halfWidth });
        const text = document.createElementNS(NS, "text");
        text.setAttribute("x", String(candidate.cx));
        text.setAttribute("y", String(candidate.cy));
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("font-size", String(fontSize));
        text.setAttribute("fill", "#dfe8ff");
        text.setAttribute("opacity", "0.8");
        text.setAttribute("pointer-events", "none");
        text.textContent = candidate.name;
        layer.appendChild(text);
        shown++;
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [view, geom, regionIndex, data.regions]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setDay((d) => {
        if (d >= data.days.length - 1) { setPlaying(false); return d; }
        return d + 1;
      });
    }, 520);
    return () => window.clearInterval(id);
  }, [playing, data.days.length]);

  // Wheel zoom is bound natively so it can cancel the page scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !geom) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const point = toUser(event.clientX, event.clientY);
      if (!point) return;
      const factor = Math.exp(-event.deltaY * 0.0016);
      setView((v) => zoomAround(v, factor, point.x, point.y, geom));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [geom, toUser]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);
  const pinch = useRef<number | null>(null);

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    travelled.current = 0;
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous || !geom) return;
    const now = toUser(event.clientX, event.clientY);
    const before = toUser(previous.x, previous.y);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!now || !before) return;
    if (pointers.current.size === 1) {
      const dx = now.x - before.x;
      const dy = now.y - before.y;
      travelled.current += Math.abs(dx) + Math.abs(dy);
      setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, geom));
      return;
    }
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return;
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    const center = toUser((a.x + b.x) / 2, (a.y + b.y) / 2);
    const previousDistance = pinch.current;
    if (previousDistance && center) setView((v) => zoomAround(v, distance / previousDistance, center.x, center.y, geom));
    pinch.current = distance;
    travelled.current += 10;
  };

  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (travelled.current > 6) return;
    const svg = svgRef.current;
    if (!svg) return;
    const target = (event.target as Element).closest("[data-region]");
    if (!target) { setPick(null); return; }
    const rect = svg.getBoundingClientRect();
    setPick({
      region: Number((target as SVGPathElement).dataset.region),
      x: Math.min(rect.width - 40, Math.max(40, event.clientX - rect.left)),
      y: Math.min(rect.height - 40, Math.max(40, event.clientY - rect.top)),
    });
  };

  const frame = frames[day] ?? frames[0] ?? Uint8Array.from(data.start);
  const dateLabel = useMemo(() => {
    const date = new Date(`${data.days[day] ?? data.days[data.days.length - 1] ?? ""}T00:00:00Z`);
    return date.toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  }, [day, data.days, locale]);

  const movedToday = byDay.get(day) ?? [];
  const holders = useMemo(() => new Set(Array.from(frame ?? [])).size, [frame]);

  const picked = pick ? {
    index: pick.region,
    region: data.regions[pick.region],
    holder: data.countries[frame?.[pick.region] ?? 0],
    event: (byRegion.get(pick.region) ?? []).filter((e) => e[0] <= day).slice(-1)[0] ?? null,
  } : null;

  return (
    <div className={full ? s.wrapFull : s.wrap}>
      <div className={full ? `${s.mapArea} ${s.mapFull}` : s.mapArea}>
        <svg
          ref={svgRef}
          className={s.svg}
          viewBox={geom ? `0 0 ${geom.width} ${geom.height}` : "0 0 1000 658"}
          preserveAspectRatio={full ? "xMidYMid slice" : "xMidYMid meet"}
          role="img"
          aria-label={t.regions}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={onClick}
        >
          <rect x="-2000" y="-2000" width="6000" height="6000" fill="#0b1220" />
          <g ref={mapRef}>
            <g ref={regionRef} />
            <g ref={nameRef} className={s.regionNames} />
            <g ref={labelRef} className={s.labels} />
          </g>
        </svg>

        {!geom && !failed && <div className={s.splash}>{t.loading}</div>}
        {failed && <div className={s.splash}>{t.failed}</div>}

        <div className={s.zoom}>
          <button type="button" onClick={() => geom && setView((v) => zoomAround(v, 1.5, geom.width / 2, geom.height / 2, geom))} aria-label={t.zoomIn}>+</button>
          <button type="button" onClick={() => geom && setView((v) => zoomAround(v, 1 / 1.5, geom.width / 2, geom.height / 2, geom))} aria-label={t.zoomOut}>−</button>
          <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={t.reset}>⟲</button>
          <button type="button" onClick={() => setFull((value) => !value)} aria-label={full ? t.exitFull : t.fullscreen}>{full ? "⤡" : "⤢"}</button>
        </div>

        <p className={s.tip}>{t.tip}</p>

        {picked && picked.region && (
          <div className={s.card} style={{ left: pick!.x, top: pick!.y }}>
            <button type="button" className={s.cardClose} onClick={() => setPick(null)} aria-label={t.close}>×</button>
            <strong className={s.cardTitle}>{picked.region.name ?? picked.region.id}</strong>
            <div className={s.cardRow}>
              <span className={s.cardLabel}>{t.heldBy}</span>
              <span className={s.cardValue}>
                {picked.holder && flagSrc(picked.holder.id) && <img src={flagSrc(picked.holder.id)!} alt="" width={18} height={12} />}
                {picked.holder ? <Link href={`/countries/${picked.holder.id}`}>{picked.holder.name}</Link> : "—"}
              </span>
            </div>
            {picked.event ? (
              <div className={s.cardRow}>
                <span className={s.cardLabel}>{t.changed}</span>
                <span className={s.cardValue}>
                  {data.countries[picked.event[2]]?.name ?? "—"} → {data.countries[picked.event[3]]?.name ?? "—"}
                </span>
              </div>
            ) : <p className={s.cardNote}>{t.noEvent}</p>}
            <div className={s.cardLinks}>
              <Link href={`/regions/${picked.region.id}`}>{t.openRegion}</Link>
              {picked.event?.[4] && <Link href={`/battles/${picked.event[4]}`}>{t.openBattle}</Link>}
            </div>
          </div>
        )}
      </div>

      <aside className={full ? `${s.side} ${s.sideFull}` : s.side}>
        <div className={s.dayBar}>
          <button type="button" className={s.play} onClick={() => setPlaying((p) => !p)} aria-label={playing ? t.pause : t.play}>
            {playing ? "❚❚" : "▶"}
          </button>
          <input
            type="range"
            min={0}
            max={data.days.length - 1}
            value={day}
            onChange={(event) => { setPlaying(false); setDay(Number(event.target.value)); }}
            aria-label={t.day}
          />
          <output className={s.date}>{dateLabel}</output>
        </div>

        <div className={s.stats}>
          <span>{data.days.length} {t.day}</span>
          <span>{holders} {t.holders}</span>
          <span>{movedToday.length} {t.moved}</span>
        </div>

        <h2 className={s.sideTitle}>{t.moved}</h2>
        {movedToday.length === 0 ? (
          <p className={s.empty}>{t.movedNone}</p>
        ) : (
          <ul className={s.moves}>
            {movedToday.map((event) => {
              const region = data.regions[event[1]];
              const from = data.countries[event[2]];
              const to = data.countries[event[3]];
              if (!region) return null;
              return (
                <li key={`${event[1]}-${event[0]}`}>
                  <Link href={`/regions/${region.id}`} className={s.moveRegion}>{region.name ?? region.id}</Link>
                  <span className={s.moveFromTo}>
                    {from && flagSrc(from.id) && <img src={flagSrc(from.id)!} alt="" width={16} height={11} />}
                    <span>{from?.name ?? "—"}</span>
                    <span className={s.arrow}>→</span>
                    {to && flagSrc(to.id) && <img src={flagSrc(to.id)!} alt="" width={16} height={11} />}
                    <span>{to?.name ?? "—"}</span>
                  </span>
                  {event[4] && <Link href={`/battles/${event[4]}`} className={s.moveBattle}>{t.battle}</Link>}
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
