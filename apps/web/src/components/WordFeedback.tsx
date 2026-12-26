/** Devolución de una seña: qué pasó y, si se parece a otra, en qué se diferencian (pares mínimos, NC). */
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/Feedback";
import { type Sign, useContrasts } from "@/lib/signs";
import type { Decision } from "@/machines/practice";

const PARAMS = { handshape: 1, minor_location: 1, movement: 1, sign_type: 1 } as const;
type Param = keyof typeof PARAMS;   // "ninguno" (sin parámetro único) → texto sin parámetro

export function WordFeedback({ d, signId, other, children }: { d: Decision; signId: string; /** la seña a la que se pareció */ other?: Sign; children?: ReactNode }) {
  const { t } = useTranslation(), near = d.resultado === "casi" || d.resultado === "se_parecio_a_otra", pairs = useContrasts(signId, near).data?.pares;
  const pair = pairs?.find((p) => p.confusable_sign_id === other?.sign_id) ?? (d.resultado === "casi" ? pairs?.[0] : undefined);
  const hint = near && pair && (pair.param in PARAMS ? t("practice.contrast", { other: pair.gloss_confusable, param: t(`practice.param.${pair.param as Param}`) }) : t("practice.contrastNear", { other: pair.gloss_confusable }));
  return (
    <Feedback d={d} otherLabel={other?.glosa} hint={hint || null}
      otherLink={other && <Link to="/look-up" search={{ q: other.glosa }} className="inline-flex min-h-12 items-center underline underline-offset-2">{t("practice.seeOther", { other: other.glosa })}</Link>}>{children}</Feedback>
  );
}
