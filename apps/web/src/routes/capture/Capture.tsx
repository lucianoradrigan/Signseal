import { useTranslation } from "react-i18next";
export default function Capture() {
  const { t } = useTranslation();
  return <h1 className="text-3xl font-semibold">{t("capture.title")}</h1>;
}
