/** Resumen de una sesión de letras: cuántas salieron, en cuánto tiempo y por qué no contaron las otras. Va donde estaba el avatar: la foca nunca aparece junto a él. */
import { Link } from "@tanstack/react-router";
import { Check, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Decision } from "@/machines/practice";
import type { SessionResult } from "@/machines/session";
import { Seal } from "./Seal";
import { Card } from "./ui/card";

/** por letra, el último intento: el de la segunda vuelta, si la hubo */
export function tally(results: SessionResult[]) {
  const last = new Map(results.map((r) => [r.item, r])), all = [...last.values()], signed = all.filter((r) => r.ok);
  return { total: all.length, signed, missed: all.filter((r) => !r.ok) };
}
export function SessionSummary({ results, why, children }: { results: SessionResult[]; why: (r: SessionResult) => Decision & { other?: string }; children?: ReactNode }) {
  const { t } = useTranslation(), { total, signed, missed } = tally(results);
  return (
    <Card className="space-y-5" data-testid="session-summary">
      <div className="flex items-center gap-4">
        <Seal pose={signed.length ? "celebrate" : "wait"} className="h-20 w-20" />
        <h2 role="status" className="text-title tabular-nums" data-testid="session-score">{t("practice.session.score", { n: signed.length, total })}</h2>
      </div>
      {signed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-heading">{t("practice.session.signed")}</h3>
          <ul className="flex flex-wrap gap-2" data-testid="session-signed">
            {signed.map((r) => (
              <li key={r.item} className="flex min-h-12 items-center gap-2 rounded-xl border border-line px-3 py-1">
                <Check aria-hidden className="h-5 w-5 text-success-line" />
                <span className="w-[1.1em] text-center text-2xl font-semibold">{r.item}</span>
                <span className="tabular-nums">{r.seconds?.toFixed(1)} s</span>
                {r.again && <span className="text-label text-muted">{t("practice.session.secondTry")}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {missed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-heading">{t("practice.session.missed")}</h3>
          <ul className="divide-y divide-line" data-testid="session-missed">
            {missed.map((r) => {
              const d = why(r);
              return (
                <li key={r.item} className="flex min-h-14 items-center gap-3 py-1">
                  <RotateCcw aria-hidden className="h-5 w-5 shrink-0 text-retry-line" />
                  <span className="w-[1.1em] shrink-0 text-center text-2xl font-semibold">{r.item}</span>
                  <span className="min-w-0 flex-1">{t([`practice.session.why.${d.motivo || d.resultado}`, `practice.session.why.${d.resultado}`, "practice.session.why.muestra la mano"], { other: d.other })}</span>
                  <Link to="/learn/letters/$letter" params={{ letter: r.item }} className="inline-flex min-h-12 shrink-0 items-center underline underline-offset-2">{t("practice.session.see", { item: r.item })}</Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {children}
    </Card>
  );
}
