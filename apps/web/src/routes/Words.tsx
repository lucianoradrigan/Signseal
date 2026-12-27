/**
 * Words: el diccionario por categorías (D-PN-16). `/words` muestra la búsqueda, las preguntas y las categorías; `?c=` abre una categoría y `?w=`, una
 * palabra, con su lista al lado: el avatar elegido hace la seña, con un recuadro de zoom a las manos. Entrar en algo suma un paso al historial;
 * pasar de una palabra a otra dentro de la lista, no: así Atrás vuelve de una vez a las categorías.
 */
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Camera, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SignPlayer, useAslAvatars } from "@/components/SignPlayer";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card, Notice } from "@/components/ui/card";
import { WordsHome } from "@/components/WordsHome";
import { categoriesOf, categoryOf, searchWords, wordsIn } from "@/lib/categories";
import { useCatalog, useDatos } from "@/lib/catalog";
import { type AlphaEntry, letterClip, signClip } from "@/lib/clips";
import { isValidated } from "@/lib/fidelity";
import { isLp, lpOfClip, lpSource, usePlatformSigns } from "@/lib/lifeprint";
import type { Sign } from "@/lib/signs";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

/** deja la palabra elegida a la vista dentro de la lista, sin mover la página */
const show = (b: HTMLButtonElement | null) => {
  const ul = b?.closest("ul"); if (!b || !ul) return;
  const a = b.getBoundingClientRect(), u = ul.getBoundingClientRect();
  if (a.top < u.top || a.bottom > u.bottom) ul.scrollTop += a.top - u.top - (u.height - a.height) / 2;
};
const LETTER_FRAMES = 15;                         // como en Look up: 0,5 s por letra a 1×
const MAX_RESULTS = 100;                          // una sola letra encuentra más de mil

export default function Words() {
  const search = useSearch({ strict: false }) as { w?: string; c?: string; q?: string };
  const nav = useNavigate(), router = useRouter();
  const plat = usePlatformSigns();
  const { data: cat } = useCatalog();
  const alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const newAvatars = useAslAvatars();
  const all = useMemo(() => (plat?.all ?? []).slice().sort((a, b) => a.glosa.localeCompare(b.glosa)), [plat]);

  // lo escrito manda y se copia a la dirección; solo al entrar en otra página del historial se lee de ella
  const [f, setF] = useState(search.q ?? ""), moved = useRef(false);
  useEffect(() => router.history.subscribe(({ action }) => { if (action.type !== "REPLACE") moved.current = true; }), [router]);
  useEffect(() => { if (moved.current) { moved.current = false; setF(search.q ?? ""); } }, [search]);
  const type = (v: string) => { moved.current = false; setF(v); void nav({ to: "/words", search: { ...search, q: v.trim() || undefined }, replace: true, resetScroll: false }); };
  const q = f.trim(), found = useMemo(() => searchWords(q, all), [q, all]);

  // la palabra manda sobre la categoría: si no es de esa, vale la suya
  const asked = search.w ? all.find((s) => s.sign_id === search.w) : undefined, missing = !!plat && !!search.w && !asked;
  const wanted = categoryOf(search.c), own = asked && categoriesOf(asked.glosa);
  const category = own ? own.find((c) => c === wanted) ?? own[0] : wanted;
  const inCategory = useMemo(() => (category ? wordsIn(category.id, all) : []), [category, all]);
  const sign = asked ?? inCategory[0];
  const list = q ? found.slice(0, MAX_RESULTS) : inCategory;
  const pick = (id: string) => void nav({ to: "/words", search: q ? { w: id, q } : { c: category?.id, w: id }, replace: !!sign });

  // al entrar en una categoría o en una palabra desaparece el enlace que tenía el foco: pasa al título de lo que se abrió
  const title = useRef<HTMLHeadingElement>(null), open = !!sign, before = useRef<boolean>(null);
  useEffect(() => { if (!plat) return; if (before.current === false && open) title.current?.focus({ preventScroll: true }); before.current = open; }, [open, plat]);

  // P-21: su video no muestra esta seña; en vez de enseñar otra, se deletrea
  const spelled = !!sign && !!plat?.spelled.has(sign.sign_id);
  const clipQ = useQuery({
    queryKey: ["word-clip", sign?.sign_id, plat?.byId.size ?? 0, spelled], enabled: !!sign && !!cat && (!spelled || !!alpha), staleTime: Infinity,
    queryFn: async () => spelled ? [...sign!.glosa.toUpperCase().replace(/[^A-Z]/g, "")].map((L) => letterClip(L, alpha!, LETTER_FRAMES)) : [await signClip(sign!, plat!.byId.get(sign!.sign_id), cat!.index.package)],
  });

  const box = (
    <label className="relative block"><span className="sr-only">Find a word</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted" />
      <input type="search" value={f} onChange={(e) => type(e.target.value)} maxLength={100} placeholder="Find a word…" autoComplete="off" data-testid="words-filter"
        className="min-h-12 w-full rounded-xl border border-field bg-white pl-10 pr-3 text-base" /></label>
  );
  const count = q && (
    <p className="text-sm tabular-nums text-muted" aria-live="polite" data-testid="words-count">
      {!plat ? "Loading…" : found.length > MAX_RESULTS ? `Showing ${MAX_RESULTS} of ${found.length} words. Keep typing to find yours.` : `${found.length} ${found.length === 1 ? "word" : "words"} found`}</p>
  );
  const notHere = missing && <Notice tone="amber" data-testid="word-missing">That word isn&apos;t in this dictionary. Search for it, or choose another one.</Notice>;
  const none = q && plat && !found.length && <p className="px-1" data-testid="words-empty">No words match “{q}”. Try fewer letters, or <Link to="/look-up" search={{ q }} className="underline underline-offset-2">see it fingerspelled</Link>.</p>;
  const words = (className: string) => (
    <ul className={className} aria-label={q ? "Words found" : category?.name} data-testid="words-list">
      {list.map((s) => <li key={s.sign_id}><Word s={s} on={s.sign_id === sign?.sign_id} spelled={!!plat?.spelled.has(s.sign_id)} where={q ? categoriesOf(s.glosa)[0].name : undefined} onPick={() => pick(s.sign_id)} /></li>)}
    </ul>
  );

  if (!sign) return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-title">Words</h1>
        <p className="max-w-3xl text-muted">Choose a word and watch how it is signed. The close-up follows the hands, so you can see the handshape.</p>
      </div>
      <div className="max-w-xl space-y-2">{box}{count}</div>
      {notHere}
      {none}
      {!plat ? !q && <p aria-live="polite">Loading the dictionary…</p> : q ? list.length > 0 && words("grid gap-2 sm:grid-cols-2 lg:grid-cols-3") : <WordsHome words={all} byId={plat.byId} />}
    </div>
  );
  const Icon = category!.icon;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h1 className="text-title">Words</h1>
        <Link to="/words" className="inline-flex min-h-12 items-center gap-2 font-medium text-brand-900 underline underline-offset-4" data-testid="all-categories"><ArrowLeft aria-hidden className="h-5 w-5" /> All categories</Link>
      </div>
      {notHere}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <Card className="flex max-h-96 flex-col gap-3 p-3 lg:max-h-[80vh]">
          {box}
          {count || <h2 className="flex items-center gap-2 px-1 text-heading text-brand-900" data-testid="category-title"><Icon aria-hidden className="h-5 w-5 shrink-0 text-brand-700" /> <span className="flex-1">{category!.name}</span> <span className="text-sm font-normal tabular-nums text-muted">{list.length} words</span></h2>}
          {none}
          {words("-mr-1 flex-1 space-y-1 overflow-y-auto pr-1")}
        </Card>
        <section className="space-y-4" aria-label="Sign">
          <div className="flex flex-wrap items-center gap-x-4">
            <h2 ref={title} tabIndex={-1} className="text-title capitalize text-brand-900" data-testid="word-title">{sign.glosa}</h2>
            <ul className="flex flex-wrap gap-x-4" aria-label="Categories of this word" data-testid="word-categories">
              {categoriesOf(sign.glosa).map((c) => <li key={c.id}><Link to="/words" search={{ c: c.id, w: sign.sign_id }} replace onClick={() => setF("")} aria-current={!q && c === category ? "true" : undefined}
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand-900 underline decoration-brand-200 underline-offset-4 hover:decoration-brand-700">{c.name}</Link></li>)}
            </ul>
          </div>
          {spelled && <Notice tone="amber"><span data-testid="no-sign">No sign available for this word yet, so the signer fingerspells it.</span></Notice>}
          {clipQ.isError && <Notice role="alert" tone="rose">Couldn&apos;t load this sign: {String(clipQ.error)}</Notice>}
          {clipQ.data ? <SignPlayer key={sign.sign_id} clips={clipQ.data} mirrored={mirrored} handZoom /> : !clipQ.isError && <p aria-live="polite">Loading the sign…</p>}
          <div className="flex flex-wrap items-start gap-4">
            <div className="max-w-2xl flex-1 basis-64 space-y-2">
              {(spelled || !isValidated(clipQ.data?.[0]?.id, clipQ.data?.[0]?.i8)) && <Badge tone="amber">Reference not yet validated by a Deaf signer</Badge>}
              {isLp(clipQ.data?.[0]?.id) && <p className="text-sm text-muted" data-testid="lifeprint-note">Motion extracted from {lpSource(lpOfClip(plat?.byId, clipQ.data?.[0]?.id))}, used here as a local reference only.</p>}
              <p className="text-sm text-muted">{newAvatars
                ? "The Woman and Man avatars are original characters made for SignSeal from its own reference drawings; textures generated with MV-Adapter (Apache 2.0) and Stable Diffusion 2.1 (CreativeML Open RAIL++-M)."
                : "The Woman and Man avatars are built with MPFB 2 from MakeHuman assets (CC0)."}</p>
            </div>
            {cat?.ncEnabled && !spelled && !isLp(sign.sign_id) && !isLp(clipQ.data?.[0]?.id)
              ? <Link to="/practice/words" search={{ sign: sign.sign_id }} className={buttonVariants()}><Camera aria-hidden className="h-5 w-5" /> Practice this sign</Link>
              : <p className="text-sm text-muted">Camera practice isn&apos;t available for this word yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

/** una palabra de la lista. `where`: su categoría, en los resultados de la búsqueda */
function Word({ s, on, spelled, where, onPick }: { s: Sign; on: boolean; spelled: boolean; where?: string; onPick: () => void }) {
  const soft = on ? "text-teal-100" : "text-muted";
  return (
    <button type="button" ref={on ? show : undefined} onClick={onPick} aria-current={on || undefined}
      className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left", on ? "bg-teal-900 text-paper" : cn("hover:bg-teal-100", where && "bg-card"))}>
      <span className="min-w-0 py-1"><span className="block capitalize" data-word={s.glosa}>{s.glosa}</span> {where && <span className={cn("block text-sm", soft)}>{where}</span>}</span>
      {spelled && <span className={cn("text-sm font-semibold", soft)}>spelled</span>}
    </button>
  );
}
