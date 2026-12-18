import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useCatalog } from "@/lib/catalog";
import { useEmbedded } from "@/lib/embed";

export function PracticeTabs() {
  const { t } = useTranslation();
  const { data } = useCatalog();
  const embedded = useEmbedded();
  if (embedded) return null;
  const tabs = [["/practice/letters", "letters"], ["/practice/speed", "speed"], ["/practice/spell", "spell"],
    ...(data?.ncEnabled ? [["/practice/words", "words"]] : [])] as [string, string][];
  return (
    <nav aria-label={t("practice.choose")} className="flex flex-wrap gap-2">
      {tabs.map(([to, k]) => (
        <Link key={to} to={to} className="inline-flex min-h-12 items-center rounded-full border border-teal-900/20 px-4 font-medium hover:bg-teal-100"
          activeProps={{ className: "bg-teal-900 text-paper hover:bg-teal-900", "aria-current": "page" }}>{t(`practice.${k}`)}</Link>
      ))}
    </nav>
  );
}
