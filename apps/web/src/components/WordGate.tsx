/** Lo que Word practice necesita antes de empezar: modo NC encendido (D-I1), una laptop (D3), el catálogo y la descarga aceptada (D2). */
import { Link } from "@tanstack/react-router";
import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NcBadge } from "@/components/NcBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { type Catalog, useCatalog } from "@/lib/catalog";
import { isPhoneLike, meteredConnection } from "@/lib/device";
import { type Sign, useSigns } from "@/lib/signs";
import { MB } from "@/lib/utils";
import { PracticeTabs } from "@/routes/PracticeTabs";

export function WordGate({ children }: { children: (cat: Catalog, signs: Sign[]) => ReactNode }) {
  const { t } = useTranslation(), { data: cat } = useCatalog(), signs = useSigns().data, phone = useMemo(() => isPhoneLike(), []);
  if (cat && !cat.ncEnabled) return <Notice>{t("nc.disabled")}</Notice>;
  if (phone) return <LaptopOnly />;
  if (!cat || !signs) return <><PracticeTabs /><WordTitle /></>;           // las palabras salen del manifiesto, y sus nombres, del léxico
  return children(cat, signs);
}
export function LaptopOnly() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" data-testid="laptop-only">
      <PracticeTabs />
      <Notice tone="amber">{t("practice.portrait")}</Notice>
      <Link to="/practice/letters" className={buttonVariants()}>{t("practice.tryLetters")}</Link>
    </div>
  );
}
export function WordTitle() {
  const { t } = useTranslation();
  return <div className="flex flex-wrap items-center gap-3"><h1 className="text-title">{t("practice.words")}</h1><NcBadge /></div>;
}
/** `go`: los modelos ya están en este equipo, o la persona aceptó bajarlos */
export function useWordDownload(cat: Catalog): { go: boolean; notice: ReactNode } {
  const { t } = useTranslation(), { cached, size } = cat.modes.words, [accepted, setAccepted] = useState(false), go = cached || accepted, metered = meteredConnection();
  return { go, notice: !go && (
    <Notice tone={metered ? "amber" : "teal"} className="space-y-3 tabular-nums" data-testid="words-download">
      <p>{t(metered ? "practice.wordsDownloadCellular" : "practice.wordsDownload", { mb: MB(size.br) })}</p>
      <Button onClick={() => setAccepted(true)}>{t("practice.download")}</Button>
    </Notice>
  ) };
}
