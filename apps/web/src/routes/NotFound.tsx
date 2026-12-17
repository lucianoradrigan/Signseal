import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "@/components/ui/button";
export default function NotFound() {
  const { t } = useTranslation();
  return <div className="space-y-4"><h1 className="text-3xl font-semibold">{t("common.notFound")}</h1><Link to="/" className={buttonVariants()}>{t("common.goHome")}</Link></div>;
}
