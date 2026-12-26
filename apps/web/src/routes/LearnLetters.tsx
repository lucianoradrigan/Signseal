import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/card";
import { ALPHABET, MOTION_LETTERS } from "@/lib/letters";

export default function LearnLetters() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <h1 className="text-title">{t("learn.title")}</h1>
      <p className="max-w-2xl text-muted">{t("learn.lead")}</p>
      <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-9">
        {ALPHABET.map((l) => (
          <li key={l}>
            <Link to="/learn/letters/$letter" params={{ letter: l }}
              className="flex aspect-square min-h-12 flex-col items-center justify-center rounded-xl border border-line bg-white text-3xl font-semibold text-brand-900 hover:bg-brand-100"
              aria-label={MOTION_LETTERS.has(l) ? `${l} — ${t("learn.motion")}` : l}>
              {l}
              {MOTION_LETTERS.has(l) && <span aria-hidden className="text-sm font-normal text-muted">↻</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Badge tone="teal">J, Z — {t("learn.notChecked")}</Badge>
    </div>
  );
}
