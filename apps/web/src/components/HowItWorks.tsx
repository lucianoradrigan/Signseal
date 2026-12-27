/** Cómo se empieza, se pausa y se avanza en una sesión manos libres. Va donde estará el avatar, hasta que se empieza. */
import { Hand, Pause, Repeat, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "./ui/card";

/** empezar, señar, pausar y lo que dura */
const ICONS = [Hand, Sparkles, Pause, Repeat];

export function HowItWorks({ steps, signer }: { steps: string[]; /** qué se verá en este lugar */ signer?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Card className="space-y-4" data-testid="how-it-works">
      <h2 className="text-heading">{t("practice.session.how")}</h2>
      <ul className="space-y-3">
        {steps.map((x, i) => { const Icon = ICONS[i % ICONS.length]; return (
          <li key={x} className="flex items-start gap-3"><span aria-hidden className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><Icon className="h-4 w-4" /></span><span className="min-w-0">{x}</span></li>
        ); })}
      </ul>
      {signer && <p className="text-muted">{signer}</p>}
    </Card>
  );
}
