import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Seal } from "@/components/Seal";
import { buttonVariants } from "@/components/ui/button";
export default function NotFound() {
  const { t } = useTranslation();
  return <div className="flex flex-col items-start gap-4"><Seal pose="wait" className="h-32 w-32" /><h1 className="text-title">{t("common.notFound")}</h1><Link to="/" className={buttonVariants()}>{t("common.goHome")}</Link></div>;
}
