/** Cómo se empieza, se pausa y se avanza en una sesión manos libres. Va donde estará el avatar, hasta que se empieza. */
import { Hand } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card } from "./ui/card";

export function HowItWorks({ steps, signer }: { steps: string[]; /** qué se verá en este lugar */ signer?: string }) {
  const { t } = useTranslation();
  return (
    <Card className="h-full space-y-4 bg-surface" data-testid="how-it-works">
      <h2 className="flex items-center gap-2 text-heading"><Hand aria-hidden className="h-6 w-6 text-active-line" /> {t("practice.session.how")}</h2>
      <ul className="list-disc space-y-2 pl-5">
        {steps.map((x) => <li key={x}>{x}</li>)}
      </ul>
      {signer && <p className="text-muted">{signer}</p>}
    </Card>
  );
}
