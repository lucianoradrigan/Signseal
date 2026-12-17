import { useTranslation } from "react-i18next";
import { NcBadge } from "@/components/NcBadge";
export default function Turns() {
  const { t } = useTranslation();
  return <div className="space-y-4"><h1 className="text-3xl font-semibold">{t("labs.title")}</h1><NcBadge /><p>{t("labs.lead")}</p></div>;
}
