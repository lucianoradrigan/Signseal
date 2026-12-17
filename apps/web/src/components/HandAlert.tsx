import { useTranslation } from "react-i18next";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Notice } from "./ui/card";

/** Alerta de mano dominante: sugiere cambiar el ajuste; nunca lo cambia sola. */
export function HandAlert({ show }: { show: boolean }) {
  const { t } = useTranslation();
  const { dominantHand, setHand, handAlertDismissed, dismissHandAlert } = useSettings();
  if (!show || handAlertDismissed) return null;
  const other = dominantHand === "right" ? "left" : "right";
  return (
    <Notice tone="amber" className="flex flex-wrap items-center gap-3" data-testid="hand-alert">
      <p className="flex-1">{t("practice.handAlert", { hand: t(`practice.${other}`) })}</p>
      <Button variant="outline" onClick={() => setHand(other)}>{t("practice.handAlertAction", { hand: t(`practice.${other}`) })}</Button>
      <Button variant="ghost" onClick={dismissHandAlert}>{t("practice.dismiss")}</Button>
    </Notice>
  );
}
