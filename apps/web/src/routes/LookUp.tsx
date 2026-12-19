/**
 * Texto → Seña (I2.2): escribir en inglés → chips (seña del léxico o deletreo con el alfabeto ASL-HG) → reproductor
 * (maniquí o esqueleto, normal y paso a paso) → "Practice this sign". Incluye el diccionario (buscar → ver → practicar).
 */
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { type Chip, holdClip, LETTERS24, letterFrame, lexIndex, resolveText } from "@signseal/asl-core";
import { type PlayerClip, SignPlayer, useAslAvatars } from "@/components/SignPlayer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge, Card, Notice } from "@/components/ui/card";
import { useCatalog, useDatos } from "@/lib/catalog";
import { isLp, LP_PREFIX, useLifeprint, withLifeprint } from "@/lib/lifeprint";
import { decodeF16, type Sign, useSigns } from "@/lib/signs";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

interface AlphaEntry { letra: string; mano: number[][]; ancho: number; alto: number }
const LETTER_FRAMES = 15;                         // 0,5 s por letra a 1×
/** I3.1 (D-I3.1-05): Look up sin texto muestra al avatar signando una seña de ejemplo (pasa la ida y vuelta M2) */
const EXAMPLE = "hello";

async function template(sign: Sign, pkg: string): Promise<Float32Array> {
  for (const url of [`/api/v1/signs/${encodeURIComponent(sign.sign_id)}/template`, `/artifacts/${pkg}/datos/${sign.plantilla}`]) {
    try { const r = await fetch(url); if (r.ok) return decodeF16(await r.arrayBuffer()); } catch { /* siguiente */ }
  }
  throw new Error(`no template for ${sign.glosa}`);
}

export default function LookUp() { return <LookUpView />; }

/** `embedded` (test drive): el texto no va a la URL y no se muestra el diccionario; `onShown` avisa de cada frase. */
export function LookUpView({ embedded = false, onShown }: { embedded?: boolean; onShown?: (q: string, chips: Chip[]) => void }) {
  const search = useSearch({ strict: false }) as { q?: string };
  const newAvatars = useAslAvatars();
  const nav = useNavigate();
  const [text, setText] = useState(embedded ? "" : search.q ?? "");
  const [localQ, setLocalQ] = useState("");
  const q = embedded ? localQ : search.q ?? "";
  const dictSigns = useSigns().data;
  const lp = useLifeprint().data;
  // I7: con los videos de Lifeprint en esta máquina, sus clips reemplazan los del diccionario y suman señas nuevas
  const lpx = useMemo(() => (dictSigns && lp ? withLifeprint(dictSigns, lp) : null), [dictSigns, lp]);
  const signs = lpx?.all;
  const alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const { data: cat } = useCatalog();
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const idx = useMemo(() => (signs ? lexIndex(signs) : null), [signs]);
  const example = !embedded && !q;
  const shownQ = q || (example ? EXAMPLE : "");
  const chips = useMemo(() => (idx && shownQ ? resolveText(shownQ, idx) : []), [idx, shownQ]);
  const [active, setActive] = useState(0);

  // clips: una plantilla por seña; cada letra de un deletreo, sostenida 0,5 s sobre el cuerpo neutro
  const clipsQ = useQuery({
    queryKey: ["lookup-clips", shownQ, !!alpha, !!signs, lpx?.byId.size ?? 0], enabled: !!alpha && !!signs && !!cat && chips.length > 0, staleTime: Infinity,
    queryFn: async () => {
      const out: (PlayerClip & { chip: number })[] = [];
      for (const [ci, c] of chips.entries()) {
        if (c.kind === "sign") {
          const s = signs!.find((x) => x.sign_id === c.sign_id)!;
          const e = lpx?.byId.get(s.sign_id);
          if (e) {   // id propio: el clip limpio del diccionario (clips.json) no lo reemplaza; el video es la referencia
            const r = await fetch(`/avatars/private/${e.file}`);
            out.push({ label: c.gloss, kind: "sign", frames: decodeF16(await r.arrayBuffer()), chip: ci, id: LP_PREFIX + e.glosa, aspect: e.aspect });
          } else out.push({ label: c.gloss, kind: "sign", frames: await template(s, cat!.index.package), chip: ci, id: s.sign_id });
        } else for (const L of c.letters) {
          const a = alpha!.find((x) => x.letra === L);
          out.push({ label: L, kind: "letter", chip: ci, frames: holdClip(letterFrame(a?.mano ?? null, a ? a.ancho / a.alto : 1), LETTER_FRAMES),
            id: L, aspect: 1, hand: a ? { pts: a.mano, aspect: a.ancho / a.alto } : undefined,
            note: c.moving.includes(L) ? "Letter with movement, shown as static for now" : undefined });
        }
      }
      return out;
    },
  });
  const clips = clipsQ.data ?? [];
  const activeChip = clips[active]?.chip ?? -1;
  const submit = (v: string) => { if (embedded) setLocalQ(v.trim()); else void nav({ to: "/look-up", search: { q: v.trim() || undefined } }); setActive(0); };
  useEffect(() => { if (q && chips.length) onShown?.(q, chips); }, [q, chips.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasNumber = chips.some((c) => c.kind === "spell" && c.reason === "number");
  const hasMoving = chips.some((c) => c.kind === "spell" && c.moving.length > 0);

  return (
    <div className="space-y-6">
      {!embedded && <div className="space-y-1"><h1 className="text-3xl font-semibold">Look up <span className="text-xl font-normal text-muted">Text → Sign</span></h1>
        <p className="text-muted">Type English words or a short sentence. Known signs are shown; anything else is fingerspelled.</p></div>}
      <form role="search" className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <label htmlFor="lookup-text" className="sr-only">English text</label>
        <input id="lookup-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="e.g. Thank you, mother. My name is Ana"
          className="min-h-12 flex-1 rounded-xl border border-black/15 bg-white px-4 text-lg" data-testid="lookup-input" autoComplete="off" />
        <Button type="submit" data-testid="lookup-go"><Search aria-hidden className="h-5 w-5" /> Show signs</Button>
      </form>
      {chips.length > 0 && (
        <section className="space-y-3" aria-label="Result">
          {example && <p className="text-lg" data-testid="lookup-example">Example: the 3D signer showing <strong>{EXAMPLE}</strong>. Type any English words above to see them signed.</p>}
          <Notice tone="amber">Word-by-word signing, not ASL grammar. Real ASL sentences use a different word order, facial grammar and space.</Notice>
          <ul className="flex flex-wrap gap-2" data-testid="chips">
            {chips.map((c, i) => <ChipView key={i} c={c} active={i === activeChip} onShow={() => setActive(clips.findIndex((x) => x.chip === i))} nc={!!cat?.ncEnabled} />)}
          </ul>
          {hasNumber && <p className="text-sm text-muted">Numbers are fingerspelled as English words for now (number signs are not in SignSeal yet).</p>}
          {hasMoving && <p className="text-sm text-muted">J and Z move in real fingerspelling; the figure shows their start shape only.</p>}
          {clipsQ.isLoading && <p aria-live="polite">Loading the references…</p>}
          {clipsQ.isError && <Notice role="alert" tone="rose">Couldn't load a reference: {String(clipsQ.error)}</Notice>}
          {clips.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <SignPlayer clips={clips} mirrored={mirrored} onClip={setActive} />
              <aside className="space-y-3">
                <Badge tone="amber">Reference not yet validated by a Deaf signer</Badge>
                <p className="text-sm text-muted" data-testid="player-credits">The motion is rebuilt from motion-capture points of one signer (asl-signs, CC BY 4.0) and hand shapes from ASL-HG (CC BY 4.0). {newAvatars
                  ? "The Woman and Man avatars are original characters made for SignSeal from its own reference drawings; their textures were generated with MV-Adapter (Apache 2.0) and Stable Diffusion 2.1 (CreativeML Open RAIL++-M)."
                  : "The Woman and Man avatars are built with MPFB 2 from MakeHuman assets (CC0)."} Signs are short clips; use Step by step and 0.25× to study them.</p>
                {isLp(clips[active]?.id) && <p className="text-sm text-muted" data-testid="lifeprint-note">This sign&apos;s motion was extracted from a Lifeprint video (Dr. Bill Vicars), used here as a local reference only.</p>}
                <PracticeLink clip={clips[active]} chip={chips[activeChip]} nc={!!cat?.ncEnabled} />
              </aside>
            </div>
          )}
        </section>
      )}
      {!embedded && <Dictionary signs={signs} onPick={(g) => { setText(g); submit(g); }} />}
    </div>
  );
}

function ChipView({ c, active, onShow, nc }: { c: Chip; active: boolean; onShow: () => void; nc: boolean }) {
  void nc;
  return (
    <li>
      <button onClick={onShow} aria-current={active || undefined} data-kind={c.kind}
        className={cn("min-h-12 rounded-xl px-4 py-2 text-left ring-1", active ? "bg-teal-900 text-paper ring-teal-900" : "bg-white ring-black/10 hover:bg-teal-100")}>
        <span className="block font-semibold">{c.kind === "sign" ? c.gloss : c.letters.join("-")}</span>
        <span className={cn("block text-xs", active ? "text-teal-100" : "text-muted")}>{c.kind === "sign" ? "sign" : c.reason === "number" ? "number, fingerspelled" : "fingerspelled"}</span>
      </button>
    </li>
  );
}

function PracticeLink({ clip, chip, nc }: { clip?: PlayerClip; chip?: Chip; nc: boolean }) {
  if (!clip || !chip) return null;
  if (clip.kind === "letter") {
    return LETTERS24.includes(clip.label)
      ? <Link to="/practice/letters" search={{ letter: clip.label }} className={buttonVariants()} data-testid="practice-this">Practice the letter {clip.label}</Link>
      : <p className="text-sm text-muted">Letter {clip.label} has movement: practice is not available yet.</p>;
  }
  if (chip.kind !== "sign") return null;
  if (isLp(chip.sign_id)) return <p className="text-sm text-muted">Practice is not available for this sign yet.</p>;
  return nc
    ? <Link to="/practice/words" search={{ sign: chip.sign_id }} className={buttonVariants()} data-testid="practice-this">Practice this sign</Link>
    : <p className="text-sm text-muted">Word practice is not available in this deployment.</p>;
}

function Dictionary({ signs, onPick }: { signs?: Sign[]; onPick: (gloss: string) => void }) {
  const [f, setF] = useState("");
  const list = useMemo(() => (signs ?? []).filter((s) => s.glosa.includes(f.toLowerCase().trim())).sort((a, b) => a.glosa.localeCompare(b.glosa)), [signs, f]);
  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-semibold">Dictionary <span className="text-base font-normal text-muted">({signs?.length ?? "…"} signs)</span></h2>
      <label className="block max-w-sm"><span className="sr-only">Filter signs</span>
        <input value={f} onChange={(e) => setF(e.target.value)} placeholder="Filter…" className="min-h-12 w-full rounded-xl border border-black/15 bg-white px-3" /></label>
      <ul className="flex flex-wrap gap-2" aria-label="Signs">
        {list.map((s) => (
          <li key={s.sign_id}><button className="min-h-12 rounded-lg bg-teal-100 px-3 hover:bg-brand-200" onClick={() => onPick(s.glosa)}>{s.glosa}</button></li>
        ))}
      </ul>
    </Card>
  );
}
