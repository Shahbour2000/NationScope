"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { createPlayerSearch, type FetchResult, type Hit, type SearchState } from "./playerSearch";
import { fmt, type Text } from "./text";
import s from "./engine.module.css";

export interface CurrentPlayer { id: string; username: string; level: number | null }

/** Calls the Economy Engine's own route. HTTP status keeps its meaning: 429 rate limit, 504 timeout, anything else an error. */
async function fetchPlayers(q: string, signal: AbortSignal): Promise<FetchResult> {
  const res = await fetch(`/api/economy/players?q=${encodeURIComponent(q)}`, { signal, headers: { accept: "application/json" } });
  if (res.status === 429) return { ok: false, kind: "rate_limited" };
  if (res.status === 504) return { ok: false, kind: "timeout" };
  if (!res.ok) return { ok: false, kind: "error" };
  const body = (await res.json()) as { results?: Hit[] };
  return Array.isArray(body.results) ? { ok: true, items: body.results } : { ok: false, kind: "error" };
}

const IDLE: SearchState = { status: "idle", query: "", items: [] };

export function PlayerPicker({ current, t }: { current: CurrentPlayer | null; t: Text }) {
  const router = useRouter(); const uid = useId(); const listId = `${uid}-list`;
  const [editing, setEditing] = useState(current === null);
  const [text, setText] = useState(""); const [st, setSt] = useState<SearchState>(IDLE);
  const [active, setActive] = useState(-1); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null);
  const searcher = useMemo(() => createPlayerSearch({ fetchPlayers, onState: (x) => { setSt(x); setActive(-1); } }), []);
  useEffect(() => () => searcher.dispose(), [searcher]);
  useEffect(() => { if (editing && current) input.current?.focus(); }, [editing, current]);

  const choose = (h: Hit) => { setOpen(false); setBusy(true); setText(h.username); router.push(`/economy/engine?pid=${encodeURIComponent(h.id)}`); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); if (st.items.length) setActive((a) => (a + 1) % st.items.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (st.items.length) setActive((a) => (a <= 0 ? st.items.length - 1 : a - 1)); }
    else if (e.key === "Enter") { const h = st.items[active]; if (open && h) { e.preventDefault(); choose(h); } else e.preventDefault(); } // selection is always explicit
    else if (e.key === "Escape") { if (open) { e.stopPropagation(); setOpen(false); setActive(-1); } else if (current) setEditing(false); }
  };

  if (current && !editing) {
    return (
      <div className={s.picked}>
        <Icon name="user" size={18} /><strong dir="auto">{current.username}</strong>{current.level !== null && <span className={s.sub}>{fmt(t.search.level, { n: current.level })}</span>}
        <button type="button" className={s.btn} style={{ marginInlineStart: "auto" }} onClick={() => { setEditing(true); setText(""); setSt(IDLE); }}>{t.search.change}</button>
      </div>
    );
  }
  const msg = st.status === "loading" ? t.search.loading : st.status === "short" ? t.search.minHint : st.status === "empty" ? t.search.empty : st.status === "rate_limited" ? t.search.rate : st.status === "timeout" ? t.search.timeout : st.status === "error" ? t.search.error : null;
  const failed = st.status === "rate_limited" || st.status === "timeout" || st.status === "error";
  const showPanel = open && st.status !== "idle";
  return (
    <div className={s.picker} ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <label className={s.ctl} htmlFor={`${uid}-in`}>{t.player}</label>
      <div className={s.pickerRow}>
        <Icon name="search" size={18} />
        <input id={`${uid}-in`} ref={input} className={s.pickerInput} dir="auto" role="combobox" aria-expanded={showPanel && st.items.length > 0} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${uid}-o${active}` : undefined}
          autoComplete="off" spellCheck={false} maxLength={40} placeholder={t.search.placeholder} value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); searcher.input(e.target.value); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
        {busy && <span className={s.sub}>{t.search.pending}</span>}
      </div>
      {showPanel && (
        <div className={s.dropdown}>
          <ul id={listId} role="listbox" aria-label={t.search.label} className={s.options}>
            {st.items.map((h, i) => (
              <li key={h.id} id={`${uid}-o${i}`} role="option" aria-selected={i === active} className={`${s.option} ${i === active ? s.optionActive : ""}`}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)} onMouseEnter={() => setActive(i)}>
                <RemoteImage src={h.avatar} size={28} fallback={<span className="img img-fallback" style={{ inlineSize: 28, blockSize: 28 }}><Icon name="user" size={16} /></span>} />
                <span className={s.optText}><strong dir="auto">{h.username}</strong><span className={s.sub}>{[h.level !== null ? fmt(t.search.level, { n: h.level }) : null, h.countryName ?? h.countryId].filter(Boolean).join(" · ")}</span></span>
              </li>
            ))}
          </ul>
          {msg && (
            <div className={`${s.optionMsg} ${failed ? s.loss : ""}`} role={failed ? "alert" : "status"} aria-live="polite">
              {msg}
              {st.status === "empty" && <div className={s.sub}>{t.search.emptyHint}</div>}
              {failed && <button type="button" className={s.btn} onClick={() => searcher.retry()}>{t.search.retry}</button>}
            </div>
          )}
          {st.status === "results" && <span className={s.srOnly} role="status">{fmt(t.search.found, { n: st.items.length })}</span>}
        </div>
      )}
    </div>
  );
}
