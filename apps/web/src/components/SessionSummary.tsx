/** Resumen de una sesión de letras: cuántas salieron, en cuánto tiempo y por qué no contaron las otras. Va donde estaba el avatar: la foca nunca aparece junto a él. */
import { Link } from "@tanstack/react-router";
import { Check, RotateCcw } from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Decision } from "@/machines/practice";
import { change } from "@/lib/improvement";
import type { SessionResult } from "@/machines/session";
import { Seal } from "./Seal";
import { Badge, Card } from "./ui/card";

/** un acierto frente a los anteriores de esa letra. `faster_ms` null: todavía no hay con qué compararlo, o ya se conocía la letra (`known`) */
export interface Compared { faster_ms: number | null; isBest: boolean; known?: boolean }
/** por letra, el último intento: el de la segunda vuelta, si la hubo */
export function tally(results: SessionResult[]) {
  const last = new Map(results.map((r) => [r.item, r])), all = [...last.values()], signed = all.filter((r) => r.ok);
  return { total: all.length, signed, missed: all.filter((r) => !r.ok) };
}
/** Los textos de una sesión: `practice.<texts>.…` si lo que se practica tiene el suyo (los números) y, si no, el de las letras */
export function useTexts(texts?: string) {
  const { t } = useTranslation();
  return useCallback((key: string, o: Record<string, unknown> = {}): string => t(texts ? [`practice.${texts}.${key}`, `practice.${key}`] : `practice.${key}`, o), [t, texts]);
}
/** dónde se ve una letra con calma */
export const LetterLink = ({ item, className, children }: { item: string; className: string; children: ReactNode }) => <Link to="/learn/letters/$letter" params={{ letter: item }} className={className}>{children}</Link>;
/** letras por practicar de nuevo: por qué no contó cada una, y dónde verla. `texts`: los de los números, donde no valen los de las letras */
export function MissedLetters({ rows, texts, link: See = LetterLink }: { rows: { letter: string; d: Decision & { other?: string }; note?: string }[]; texts?: string; link?: typeof LetterLink }) {
  const { t } = useTranslation();
  return (
    <ul className="divide-y divide-line" data-testid="session-missed">
      {rows.map(({ letter, d, note }) => (
        <li key={letter} className="flex min-h-14 items-center gap-3 py-1">
          <RotateCcw aria-hidden className="h-5 w-5 shrink-0 text-retry-line" />
          <span className="w-[1.1em] shrink-0 text-center text-2xl font-semibold">{letter}</span>
          <span className="min-w-0 flex-1">{t([...(texts ? [`practice.${texts}.session.why.${d.motivo || d.resultado}`] : []), `practice.session.why.${d.motivo || d.resultado}`, `practice.session.why.${d.resultado}`, "practice.session.why.muestra la mano"], { other: d.other })}
            {note && <span className="block text-label tabular-nums text-muted">{note}</span>}</span>
          <See item={letter} className="inline-flex min-h-12 shrink-0 items-center underline underline-offset-2">{t("practice.session.see", { item: letter })}</See>
        </li>
      ))}
    </ul>
  );
}
export function SessionSummary({ results, digits, vs, why, texts, link, children }: { results: SessionResult[]; texts?: string; link?: typeof LetterLink; /** decimales de los tiempos */ digits: number; vs: (r: SessionResult) => Compared | undefined; why: (r: SessionResult) => Decision & { other?: string }; children?: ReactNode }) {
  const { t } = useTranslation(), { total, signed, missed } = tally(results), tt = useTexts(texts);
  const all = signed.map((r) => ({ r, c: vs(r) })), compared = all.flatMap(({ c }) => c?.faster_ms ?? []), known = all.filter(({ c }) => c?.known);
  const lines = [compared.length > 0 && t("practice.time.sum", { n: compared.filter((ms) => change(ms, digits).key === "faster").length, total: compared.length }),
    all.some(({ c }) => c && !c.known && c.faster_ms === null) && tt("time.sumBaseline"),
    known.length > 0 && tt("time.sumKnown", { items: known.map(({ r }) => r.item).join(", ") })].filter(Boolean);
  return (
    <Card className="animate-panel space-y-5" data-testid="session-summary">
      <div className="flex items-center gap-4">
        <Seal pose={signed.length ? "celebrate" : "wait"} className="h-20 w-20" />
        <h2 role="status" className="text-title tabular-nums" data-testid="session-score">{tt("session.score", { n: signed.length, total })}</h2>
      </div>
      {signed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-heading">{t("practice.session.signed")}</h3>
          <ul className="flex flex-wrap gap-2" data-testid="session-signed">
            {all.map(({ r, c }) => {
              const d = c && c.faster_ms !== null ? change(c.faster_ms, digits) : null;
              return (
              <li key={r.item} className="flex min-h-12 flex-wrap items-center gap-x-2 rounded-xl border border-line px-3 py-1">
                <Check aria-hidden className="h-5 w-5 text-success-line" />
                <span className="w-[1.1em] text-center text-2xl font-semibold">{r.item}</span>
                <span className="whitespace-nowrap tabular-nums">{r.seconds?.toFixed(digits)} s</span>
                {d && <span className="whitespace-nowrap text-label tabular-nums text-muted">{t(`practice.time.${d.key}`, { s: d.s })}{d.key === "same" && ` ${t("practice.time.than.same")}`}</span>}
                {c?.isBest && <Badge tone="moss">{t("practice.speedNew")}</Badge>}
                {r.again && <span className="text-label text-muted">{t("practice.session.secondTry")}</span>}
              </li>
              );
            })}
          </ul>
          {lines.length > 0 && <div className="space-y-1 tabular-nums" data-testid="session-times">{lines.map((x) => <p key={x as string}>{x}</p>)}</div>}
        </section>
      )}
      {missed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-heading">{t("practice.session.missed")}</h3>
          <MissedLetters texts={texts} link={link} rows={missed.map((r) => ({ letter: r.item, d: why(r) }))} />
        </section>
      )}
      {children}
    </Card>
  );
}
