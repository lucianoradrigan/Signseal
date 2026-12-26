/**
 * Words: el diccionario (palabras con video de referencia + preguntas WH) y el avatar elegido mostrando la seña, con un
 * recuadro de zoom a las manos al lado.
 */
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Camera, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { SignPlayer, useAslAvatars } from "@/components/SignPlayer";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card, Notice } from "@/components/ui/card";
import { useCatalog, useDatos } from "@/lib/catalog";
import { type AlphaEntry, letterClip, signClip } from "@/lib/clips";
import { isValidated } from "@/lib/fidelity";
import { isLp, lpOfClip, lpSource, usePlatformSigns, WH } from "@/lib/lifeprint";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

/** deja la palabra elegida a la vista dentro de la lista, sin mover la página */
const show = (b: HTMLButtonElement | null) => {
  const ul = b?.closest("ul"); if (!b || !ul) return;
  const a = b.getBoundingClientRect(), u = ul.getBoundingClientRect();
  if (a.top < u.top || a.bottom > u.bottom) ul.scrollTop += a.top - u.top - (u.height - a.height) / 2;
};
const LETTER_FRAMES = 15;                         // como en Look up: 0,5 s por letra a 1×

export default function Words() {
  const search = useSearch({ strict: false }) as { w?: string };
  const nav = useNavigate();
  const plat = usePlatformSigns();
  const { data: cat } = useCatalog();
  const alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const newAvatars = useAslAvatars();
  const [f, setF] = useState("");
  const [onlyWh, setOnlyWh] = useState(false);
  const all = useMemo(() => (plat?.all ?? []).slice().sort((a, b) => a.glosa.localeCompare(b.glosa)), [plat]);
  const list = useMemo(() => {
    const q = f.trim().toLowerCase();
    return all.filter((s) => (!onlyWh || WH.has(s.glosa.toLowerCase())) && (!q || s.glosa.toLowerCase().includes(q) || s.variantes_de_glosa.some((v) => v.toLowerCase().includes(q))));
  }, [all, f, onlyWh]);
  const sign = all.find((s) => s.sign_id === search.w) ?? all.find((s) => s.glosa === "what") ?? all[0];
  const pick = (id: string) => void nav({ to: "/words", search: { w: id }, replace: true });
  // P-21: su video no muestra esta seña; en vez de enseñar otra, se deletrea
  const spelled = !!sign && !!plat?.spelled.has(sign.sign_id);
  const clipQ = useQuery({
    queryKey: ["word-clip", sign?.sign_id, plat?.byId.size ?? 0, spelled], enabled: !!sign && !!cat && (!spelled || !!alpha), staleTime: Infinity,
    queryFn: async () => spelled ? [...sign!.glosa.toUpperCase().replace(/[^A-Z]/g, "")].map((L) => letterClip(L, alpha!, LETTER_FRAMES)) : [await signClip(sign!, plat!.byId.get(sign!.sign_id), cat!.index.package)],
  });
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title">Words</h1>
        <p className="max-w-3xl text-muted">Choose a word and watch how it is signed. The close-up follows the hands, so you can see the handshape.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <Card className="flex max-h-80 flex-col gap-3 p-3 lg:max-h-[80vh]">
          <label className="relative block"><span className="sr-only">Find a word</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted" />
            <input type="search" value={f} onChange={(e) => setF(e.target.value)} placeholder="Find a word…" data-testid="words-filter"
              className="min-h-12 w-full rounded-xl border border-field bg-white pl-10 pr-3 text-base" /></label>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-brand-700" checked={onlyWh} onChange={(e) => setOnlyWh(e.target.checked)} />Only question words (WH)</label>
          <p className="text-sm tabular-nums text-muted" aria-live="polite">{plat ? `${list.length} of ${all.length} words` : "Loading…"}</p>
          {plat && list.length === 0 && <p className="px-1" data-testid="words-empty">No words match{f.trim() && <> “{f.trim()}”</>}. Try fewer letters, or <Link to="/look-up" search={{ q: f.trim() || undefined }} className="underline underline-offset-2">see it fingerspelled</Link>.</p>}
          <ul className="-mr-1 flex-1 space-y-1 overflow-y-auto pr-1" aria-label="Words" data-testid="words-list">
            {list.map((s) => (
              <li key={s.sign_id}>
                <button type="button" ref={s.sign_id === sign?.sign_id ? show : undefined} onClick={() => pick(s.sign_id)} aria-current={s.sign_id === sign?.sign_id || undefined}
                  className={cn("flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left capitalize",
                    s.sign_id === sign?.sign_id ? "bg-teal-900 text-paper" : "hover:bg-teal-100")}>
                  {s.glosa}{plat?.spelled.has(s.sign_id) && <span className={cn("text-sm font-semibold normal-case", s.sign_id === sign?.sign_id ? "text-teal-100" : "text-muted")}>spelled</span>}{WH.has(s.glosa.toLowerCase()) && <span className={cn("text-sm font-semibold", s.sign_id === sign?.sign_id ? "text-teal-100" : "text-teal-700")}>WH</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <section className="space-y-4" aria-label="Sign">
          {sign && <h2 className="text-title capitalize text-brand-900" data-testid="word-title">{sign.glosa}</h2>}
          {spelled && <Notice tone="amber"><span data-testid="no-sign">No sign available for this word yet, so the signer fingerspells it.</span></Notice>}
          {clipQ.isError && <Notice role="alert" tone="rose">Couldn&apos;t load this sign: {String(clipQ.error)}</Notice>}
          {clipQ.data ? <SignPlayer key={sign!.sign_id} clips={clipQ.data} mirrored={mirrored} handZoom /> : !clipQ.isError && <p aria-live="polite">Loading the sign…</p>}
          <div className="flex flex-wrap items-start gap-4">
            <div className="max-w-2xl flex-1 basis-64 space-y-2">
              {(spelled || !isValidated(clipQ.data?.[0]?.id, clipQ.data?.[0]?.i8)) && <Badge tone="amber">Reference not yet validated by a Deaf signer</Badge>}
              {sign && isLp(clipQ.data?.[0]?.id) && <p className="text-sm text-muted" data-testid="lifeprint-note">Motion extracted from {lpSource(lpOfClip(plat?.byId, clipQ.data?.[0]?.id))}, used here as a local reference only.</p>}
              <p className="text-sm text-muted">{newAvatars
                ? "The Woman and Man avatars are original characters made for SignSeal from its own reference drawings; textures generated with MV-Adapter (Apache 2.0) and Stable Diffusion 2.1 (CreativeML Open RAIL++-M)."
                : "The Woman and Man avatars are built with MPFB 2 from MakeHuman assets (CC0)."}</p>
            </div>
            {sign && cat?.ncEnabled && !spelled && !isLp(sign.sign_id) && !isLp(clipQ.data?.[0]?.id)
              ? <Link to="/practice/words" search={{ sign: sign.sign_id }} className={buttonVariants()}><Camera aria-hidden className="h-5 w-5" /> Practice this sign</Link>
              : <p className="text-sm text-muted">Camera practice isn&apos;t available for this word yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
