/** Lo primero que se ve en Words (§5 de la serie "Palabras y números"; D-PN-16): las preguntas y, debajo, las categorías. La lista de palabras sale al entrar en una. */
import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { categoryOf, countByCategory, QUESTIONS } from "@/lib/categories";
import { fidelityOf } from "@/lib/fidelity";
import { LP_PREFIX, type LpEntry } from "@/lib/lifeprint";
import type { Sign } from "@/lib/signs";

/** ¿la seña que se va a ver falló las medidas? Es el mismo aviso que después pone el reproductor */
const isLow = (s: Sign, e?: LpEntry) => fidelityOf({ kind: "sign", label: s.glosa, id: e ? LP_PREFIX + e.glosa : s.sign_id }, false, e?.i8) === "low";

export function WordsHome({ words, byId }: { words: Sign[]; byId: Map<string, LpEntry> }) {
  const Icon = categoryOf("question-words")!.icon;
  const questions = QUESTIONS.flatMap((q) => { const sign = words.find((s) => s.glosa.toLowerCase() === q.word); return sign ? [{ ...q, sign }] : []; });
  return (
    <div className="space-y-8">
      <Card className="space-y-4 border-brand-700 max-sm:p-4 sm:p-6" data-testid="questions">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-heading text-brand-900"><Icon aria-hidden className="h-6 w-6 text-brand-700" /> Question words</h2>
          <p className="text-muted">Start here. They help you keep a conversation going.</p>
        </div>
        <ul className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3">
          {questions.map((q) => (
            <li key={q.word}>
              <Link to="/words" search={{ c: "question-words", w: q.sign.sign_id }} data-testid={`question-${q.word}`} className="flex h-full flex-col items-start gap-1 rounded-xl bg-brand-100 p-3 hover:bg-brand-200 sm:p-4">
                <span className="text-2xl font-bold uppercase tracking-wide text-brand-900">{q.word}</span>
                <span className="font-medium">{q.meaning}</span>
                <span className="text-ink">“{q.example}”</span>
                {isLow(q.sign, byId.get(q.sign.sign_id)) && <Badge tone="coral" className="mt-auto">Low accuracy</Badge>}
              </Link>
            </li>
          ))}
        </ul>
        {/* en las siete preguntas principales las cejas bajan al máximo del avatar, que aun así es poco, sobre todo en Man (D-WH-01) */}
        <p className="hl flex gap-3 rounded-lg px-4 py-3" data-testid="eyebrow-tip"><Eye aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          <span><strong>Lower your eyebrows</strong> while you ask. In ASL, these questions usually go with lowered eyebrows. The 3D signer lowers its own only a little, so make yours easy to see.</span></p>
      </Card>
      <section aria-labelledby="categories" className="space-y-4">
        <h2 id="categories" className="text-heading">Categories</h2>
        <ul className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4" data-testid="categories">
          {countByCategory(words).filter((x) => x.category.id !== "question-words").map(({ category: { id, name, icon: I }, n }) => (
            <li key={id}>
              <Link to="/words" search={{ c: id }} data-testid={`category-${id}`} className="flex h-full min-h-16 items-center gap-3 min-[360px]:max-sm:flex-col min-[360px]:max-sm:items-start min-[360px]:max-sm:gap-2 rounded-2xl border border-line bg-card p-3 shadow-card hover:bg-brand-100">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><I className="h-6 w-6" /></span>
                <span className="min-w-0"><span className="block font-semibold text-brand-900">{name}</span> <span className="block text-sm tabular-nums text-muted">{n} {n === 1 ? "word" : "words"}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
