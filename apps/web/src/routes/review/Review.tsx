/**
 * /review (no listada): modo supervisión (I8, Fase 7; D-I8-63 y D-I8-64). Una persona que sabe ASL recorre las letras y palabras que muestra el
 * avatar y dice cuáles están bien y qué corregir. Con el modo apagado, o por la red, esta página no existe.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Download, Search, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, Notice, Progress } from "@/components/ui/card";
import { useCatalog, useDatos } from "@/lib/catalog";
import type { AlphaEntry } from "@/lib/clips";
import { usePlatformSigns } from "@/lib/lifeprint";
import { type ClipLib, loadClipLib } from "@/lib/playerPoses";
import { cn } from "@/lib/utils";
import NotFound from "../NotFound";
import { ApiError, checkKey, forgetKey, type ReviewApi, reviewApi, savedKey, savedPlace, savedWho, savePlace, saveSession, type Session } from "./api";
import { unsaved } from "./draft";
import { BOX, Gate } from "./Gate";
import { type ItemHandle, ItemReview } from "./ItemReview";
import { type FilterId, FILTERS, isFilter, keyOf, matches, nameOf, progress, STATE_LABEL, type Target, targets, visible } from "./queue";

export default function Review() {
  const [step, setStep] = useState<"checking" | "off" | "gate" | "open">("checking"), [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    let live = true; const key = savedKey(), who = savedWho();
    void checkKey(key).then((r) => { if (!live) return; if (r === "ok" && who) { setSession({ key, ...who }); setStep("open"); } else setStep(r === "off" ? "off" : "gate"); });
    return () => { live = false; };
  }, []);
  const locked = useCallback(() => { forgetKey(); setSession(null); setStep("gate"); }, []);
  if (step === "checking") return <p role="status">Loading…</p>;
  if (step === "off") return <NotFound />;
  if (step === "gate" || !session) return <Gate changing={!!session} onOff={() => setStep("off")} onOpen={(s) => { saveSession(s); setSession(s); setStep("open"); }} />;
  return <Desk key={session.author} session={session} onLocked={locked} onChange={() => setStep("gate")} />;
}

const KEYS = [["C", "Correct"], ["N", "Needs correction"], ["U", "Not sure"], ["J", "Next sign"], ["K", "Previous sign"], ["W", "Switch between Woman and Man"]] as const;

function Desk({ session, onLocked, onChange }: { session: Session; onLocked: () => void; onChange: () => void }) {
  const search = useSearch({ strict: false }) as { k?: "letter" | "sign"; id?: string }, nav = useNavigate(), [place] = useState(savedPlace);
  const api = useMemo(() => reviewApi(session), [session]), plat = usePlatformSigns(), { data: cat } = useCatalog(), alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const [lib, setLib] = useState<ClipLib | null>(null); useEffect(() => { void loadClipLib().then(setLib); }, []);
  const items = useQuery({ queryKey: ["review", "items"], queryFn: api.items, retry: false, refetchInterval: 60_000, refetchOnWindowFocus: true });
  useEffect(() => { if (items.error instanceof ApiError && items.error.status === 403) onLocked(); }, [items.error, onLocked]);
  const all = useMemo(() => (plat && lib ? targets(plat, lib) : null), [plat, lib]), served = useMemo(() => new Map((items.data?.items ?? []).map((x) => [keyOf(x), x])), [items.data]);

  const [kind, setKind] = useState<"letter" | "sign">(search.k ?? place.kind ?? "letter"), [filter, setFilter] = useState<FilterId>(isFilter(place.filter) ? place.filter : "todo"), [text, setText] = useState("");
  const [shortcuts, setShortcuts] = useState(place.shortcuts ?? true), item = useRef<ItemHandle>(null);
  const wanted = search.id ? `${search.k ?? "letter"} ${search.id}` : place.id ? `${place.kind ?? "letter"} ${place.id}` : null;
  // sin nada pedido, la primera de la lista. Se decide una vez: si no, al aprobarla saltaría sola a la siguiente
  const [chosen, setChosen] = useState<string | null>(wanted), ready = !!all && !!items.data;
  const target = all?.find((t) => keyOf(t) === chosen) ?? null;
  // las que se abrieron con este filtro
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(wanted ? [wanted] : [])), show = (k: "letter" | "sign", f: FilterId, t = "") => { setKind(k); setFilter(f); setText(t); setOpened(new Set(chosen ? [chosen] : [])); };
  const list = useMemo(() => (all && items.data ? visible(all, served, kind, filter, text, opened) : []), [all, items.data, served, kind, filter, text, opened]), left = list.filter((t) => matches(filter, t, served.get(keyOf(t)))).length;
  const pick = useCallback((t: Target, focus = false) => {
    setChosen(keyOf(t)); setOpened((o) => new Set(o).add(keyOf(t))); savePlace({ kind: t.kind, id: t.id }); void nav({ to: "/review", search: { k: t.kind, id: t.id }, replace: true });
    if (focus) requestAnimationFrame(() => document.getElementById("review-title")?.focus());
  }, [nav]);
  useEffect(() => { if (ready && !target && list[0]) pick(list[0]); }, [ready, target, list, pick]);
  useEffect(() => { if (search.id && search.k && `${search.k} ${search.id}` !== chosen) { const k = `${search.k} ${search.id}`; setChosen(k); setOpened((o) => new Set(o).add(k)); setKind(search.k); } }, [search.k, search.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = target ? list.findIndex((t) => t === target) : -1, next = at >= 0 ? list[at + 1] : list[0], previous = at > 0 ? list[at - 1] : undefined;
  const live = useRef({ next, previous, pick }); live.current = { next, previous, pick };
  useEffect(() => {
    if (!shortcuts) return;
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || (t.tagName === "INPUT" && !["checkbox", "radio", "range", "button"].includes((t as HTMLInputElement).type))) return;
      const l = live.current, run = ({ c: () => item.current?.correct(), n: () => item.current?.correction(), u: () => item.current?.notSure(), w: () => item.current?.other(), j: () => l.next && l.pick(l.next, true), k: () => l.previous && l.pick(l.previous, true) } as Record<string, () => unknown>)[e.key.toLowerCase()];
      if (run) { e.preventDefault(); run(); }
    };
    document.addEventListener("keydown", down); return () => document.removeEventListener("keydown", down);
  }, [shortcuts]);

  // la seña abierta, a la vista dentro de la lista, sin mover la página
  const scroller = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = scroller.current, li = ul?.querySelector<HTMLElement>('[aria-current="true"]'); if (!ul || !li) return;
    const y = li.getBoundingClientRect().top - ul.getBoundingClientRect().top;
    if (y < 0 || y > ul.clientHeight - li.offsetHeight) ul.scrollTop += y - ul.clientHeight / 3;
  }, [chosen, kind, filter, ready]);

  const L = all && progress(all, served, "letter"), W = all && progress(all, served, "sign"), waiting = (L?.waiting ?? 0) + (W?.waiting ?? 0);
  const lost = unsaved(session.author).filter((i) => keyOf(i) !== chosen);
  const goWaiting = () => { const k = L!.waiting ? "letter" : "sign", t = visible(all!, served, k, "waiting", "")[0]; show(k, "waiting"); savePlace({ filter: "waiting" }); if (t) pick(t, true); };
  return (
    <div className="space-y-6" data-testid="review-desk">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Review signs</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-muted"><span data-testid="review-who">Reviewing as {session.author} · {session.fluent ? "fluent in ASL" : "not fluent in ASL"}</span><Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={onChange}>Change</Button></p>
      </div>
      {items.isError && <Notice role="alert" tone="rose" className="flex flex-wrap items-center gap-3"><span className="flex-1">{String((items.error as Error).message)}</span><Button variant="outline" onClick={() => void items.refetch()}>Try again</Button></Notice>}
      {!ready && !items.isError && <p role="status">Loading the signs…</p>}
      {ready && L && W && <>
        <div className="grid gap-4 sm:grid-cols-2" data-testid="review-progress">
          {([["letters", L], ["words", W]] as const).map(([n, p]) => <div key={n} className="space-y-1"><p className="font-medium">{p.reviewed} of {p.total.toLocaleString("en")} {n} reviewed <span className="font-normal text-muted">· {p.approved} approved</span></p><Progress value={p.total ? p.reviewed / p.total : 0} label={`${n} reviewed`} /></div>)}
        </div>
        {waiting > 0 && <Notice tone="amber" className="flex flex-wrap items-center gap-3" data-testid="review-waiting"><span className="flex-1"><strong>{waiting} {waiting === 1 ? "sign is" : "signs are"} waiting for you:</strong> a correction was made, or there is a question.</span><Button variant="outline" onClick={goWaiting}>Show {waiting === 1 ? "it" : "them"}</Button></Notice>}
        {lost.length > 0 && <Notice role="alert" tone="rose" className="flex flex-wrap items-center gap-3"><span className="flex-1">Some text is only in this browser and was not saved. Open each sign to save it:</span>{lost.map((i) => { const t = all!.find((x) => keyOf(x) === keyOf(i)); return t && <Button key={keyOf(i)} variant="outline" onClick={() => { setKind(t.kind); pick(t, true); }}>{nameOf(t)}</Button>; })}</Notice>}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <nav aria-label="Signs to review" className="lg:sticky lg:top-20 lg:self-start">
            <Card className="flex max-h-[24rem] flex-col gap-3 p-3 lg:max-h-[calc(100dvh-6rem)]">
              <div role="group" aria-label="What to review" className="flex rounded-xl bg-white p-1 ring-1 ring-line">
                {([["letter", "Letters"], ["sign", "Words"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => show(k, filter)} data-testid={`kind-${k}`} className={cn("min-h-11 flex-1 rounded-lg px-2 font-medium", kind === k ? "bg-brand-900 text-white" : "text-brand-900 hover:bg-brand-100")}>{l}</button>)}
              </div>
              <label className="block text-sm font-medium">Show
                <select value={filter} onChange={(e) => { const f = e.target.value as FilterId; show(kind, f, text); savePlace({ filter: f }); }} className={`${BOX} mt-1 min-h-11 font-normal`} data-testid="review-filter">{FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
              {kind === "sign" && <label className="relative block"><span className="sr-only">Find a word</span><Search aria-hidden className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-muted" />
                <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a word…" className={`${BOX} min-h-11 pl-10`} data-testid="review-find" /></label>}
              <p className="text-sm text-muted" aria-live="polite" data-testid="review-count">{left.toLocaleString("en")} {kind === "letter" ? "letter" : "word"}{left === 1 ? "" : "s"}</p>
              <ul ref={scroller} className="-mr-1 flex-1 space-y-1 overflow-y-auto p-1" aria-label={kind === "letter" ? "Letters" : "Words"} data-testid="review-list">
                {list.map((t) => { const on = t === target, s = served.get(keyOf(t))?.state ?? "not_reviewed"; return (
                  <li key={keyOf(t)}><button type="button" onClick={() => pick(t)} aria-current={on ? "true" : undefined} data-item={keyOf(t)} data-state={s} className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-1 text-left", on ? "bg-brand-900 text-white" : "hover:bg-brand-100")}>
                    <span className="min-w-0 break-words font-medium">{t.label}</span><span className={cn("shrink-0 text-right text-xs", on ? "text-white" : t.auto === "low" && s === "not_reviewed" ? "text-bad-700" : "text-muted")}>{s === "not_reviewed" ? (t.auto === "low" ? "Low accuracy" : "") : STATE_LABEL[s]}</span></button></li>); })}
              </ul>
              {list.length === 0 && <p className="text-sm text-muted">Nothing here. Try another option in "Show".</p>}
            </Card>
          </nav>
          {target && alpha && lib && cat ? <ItemReview key={keyOf(target)} ref={item} target={target} session={session} api={api} overview={items.data!} alpha={alpha} lib={lib} pkg={cat.index.package} onLocked={onLocked} onNext={next && (() => pick(next, true))} onPrevious={previous && (() => pick(previous, true))} />
            : <p role="status">{list.length || target ? "Loading the sign…" : "Choose a sign from the list."}</p>}
        </div>
        <Backup api={api} />
        <section aria-label="Keyboard shortcuts" className="space-y-2 text-sm"><label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium"><input type="checkbox" className="h-5 w-5 accent-brand-700" checked={shortcuts} onChange={(e) => { setShortcuts(e.target.checked); savePlace({ shortcuts: e.target.checked }); }} data-testid="shortcuts" />Keyboard shortcuts</label>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-muted">{KEYS.map(([k, l]) => <li key={k}><kbd className="rounded border border-[#77708c] px-1.5 font-sans font-semibold text-ink">{k}</kbd> {l}</li>)}</ul></section>
      </>}
    </div>
  );
}

function Backup({ api }: { api: ReviewApi }) {
  const qc = useQueryClient(), file = useRef<HTMLInputElement>(null), [message, setMessage] = useState(""), [error, setError] = useState("");
  const run = async (f: () => Promise<string>) => { setMessage(""); setError(""); try { setMessage(await f()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };
  const save = () => run(async () => {
    const x = await api.export(), a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(x, null, 1)], { type: "application/json" }));
    a.href = url; a.download = `signseal-reviews-${x.exported_at.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return `${x.reviews.length} ${x.reviews.length === 1 ? "review" : "reviews"} exported.`;
  });
  const bring = (f: File) => run(async () => {
    let x: unknown; try { x = JSON.parse(await f.text()); } catch { throw new Error("This file is not a SignSeal backup. Nothing was changed."); }
    const n = await api.import(x).catch((e: unknown) => { throw new Error(`Nothing was imported. ${e instanceof Error ? e.message : String(e)}`); });
    void qc.invalidateQueries({ queryKey: ["review", "items"] }); void qc.invalidateQueries({ queryKey: ["review", "cards"] });
    return `Imported: ${n.added} new, ${n.updated} updated, ${n.restored} restored, ${n.unchanged + n.kept_local} already here.`;
  });
  return (
    <section aria-label="Backup" className="space-y-2">
      <h2 className="text-lg font-semibold">Backup</h2>
      <p className="text-sm text-muted">Reviews live only on this computer. Export a copy from time to time.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void save()} data-testid="export"><Download aria-hidden className="h-5 w-5" />Export</Button>
        <Button variant="outline" onClick={() => file.current?.click()} data-testid="import"><Upload aria-hidden className="h-5 w-5" />Import</Button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" data-testid="import-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void bring(f); }} />
      </div>
      <p role="status" className="text-sm font-medium text-ok-700" data-testid="backup-message">{message}</p>
      {error && <p role="alert" className="text-sm font-medium text-bad-700" data-testid="backup-error">{error}</p>}
    </section>
  );
}
