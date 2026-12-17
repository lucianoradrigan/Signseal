import { useTranslation } from "react-i18next";
import { Badge } from "./ui/card";
export const NcBadge = () => { const { t } = useTranslation(); return <Badge tone="amber">{t("nc.badge")}</Badge>; };
