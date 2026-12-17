import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/card";
import { ALPHABET, MOTION_LETTERS } from "@/lib/letters";

export default function LearnLetters() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">{t("learn.title")}</h1>
      <p className="max-w-2xl text-muted">{t("learn.lead")}</p>
      <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-9">
        {ALPHABET.map((l) => (
          <li key={l}>
            <Link to="/learn/letters/$letter" params={{ letter: l }}
              className="flex aspect-square min-h-12 flex-col items-center justify-center rounded-2xl bg-white font-display text-3xl font-semibold text-teal-900 shadow-sm ring-1 ring-black/5 hover:bg-teal-100"
              aria-label={MOTION_LETTERS.has(l) ? `${l} — ${t("learn.motion")}` : l}>
              {l}
              {MOTION_LETTERS.has(l) && <span aria-hidden className="text-xs font-normal text-muted">↻</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Badge tone="teal">J, Z — {t("learn.notChecked")}</Badge>
    </div>
  );
}
