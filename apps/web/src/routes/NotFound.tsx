import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Seal } from "@/components/Seal";
import { buttonVariants } from "@/components/ui/button";
export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
      <Seal pose="wait" className="h-32 w-32" />
      <div className="space-y-4">
        <div className="space-y-1"><h1 className="text-title">{t("common.notFound")}</h1><p className="text-muted">{t("common.notFoundHelp")}</p></div>
        <div className="flex flex-wrap gap-2">
          <Link to="/" className={buttonVariants()}>{t("common.goHome")}</Link>
          <Link to="/spelling" className={buttonVariants({ variant: "outline" })}>Spelling</Link>
          <Link to="/words" className={buttonVariants({ variant: "outline" })}>Words</Link>
        </div>
      </div>
    </div>
  );
}
