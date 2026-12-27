/** Resumen de una sesión de Word practice: cuáles salieron, y por qué no contaron las otras, con un enlace a verlas. Va donde estaba el avatar. */
import { Link } from "@tanstack/react-router";
import { Check, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Decision } from "@/machines/practice";
import type { SessionResult } from "@/machines/session";
import { Seal } from "./Seal";
import { tally } from "./SessionSummary";
import { Card } from "./ui/card";

export function WordSummary({ results, name, why, children }: { results: SessionResult[]; name: (id: string) => string; why: (r: SessionResult) => Decision & { other?: string }; children?: ReactNode }) {
  const { t } = useTranslation(), { total, signed, missed } = tally(results);
  return (
    <Card className="animate-panel space-y-5" data-testid="session-summary">
      <div className="flex items-center gap-4">
        <Seal pose={signed.length ? "celebrate" : "wait"} className="h-20 w-20" />
        <h2 role="status" className="text-title tabular-nums" data-testid="session-score">{t("practice.word.score", { n: signed.length, total })}</h2>
      </div>
      {signed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-heading">{t("practice.session.signed")}</h3>
          <ul className="flex flex-wrap gap-2" data-testid="session-signed">
            {signed.map((r) => (
              <li key={r.item} className="flex min-h-12 items-center gap-2 rounded-xl border border-line px-3 py-1">
                <Check aria-hidden className="h-5 w-5 text-success-line" /><span className="font-semibold">{name(r.item)}</span>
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
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{name(r.item)}</span>
                    {d.cause ? t(`practice.word.whyCause.${d.cause}`) : t([`practice.word.why.${d.motivo || d.resultado}`, `practice.word.why.${d.resultado}`, "practice.word.why.muestra la mano"], { other: d.other })}</span>
                  <Link to="/look-up" search={{ q: name(r.item) }} className="inline-flex min-h-12 shrink-0 items-center underline underline-offset-2">{t("practice.session.see", { item: name(r.item) })}</Link>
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
