import { Link, useParams } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HandViewer } from "@/components/HandViewer";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { useDatos } from "@/lib/catalog";
import { MOTION_LETTERS, watchHint } from "@/lib/letters";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function LearnLetter() {
  const { t } = useTranslation();
  const { letter } = useParams({ strict: false }) as { letter: string };
  const L = letter.toUpperCase();
  const { data } = useDatos<{ letra: string; mano: number[][] }[]>("alfabeto.json");
  const left = useSettings((s) => s.dominantHand) === "left";
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const ref = data?.find((x) => x.letra === L);
  const hint = watchHint(L);
  return (
    <div className="space-y-6">
      <Link to="/learn/letters" className={buttonVariants({ variant: "ghost" })}><ChevronLeft aria-hidden />{t("learn.back")}</Link>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-7xl font-bold text-brand-900">{L}</h1>
            <div role="group" aria-label={t("learn.viewer")} className="flex gap-1 rounded-xl bg-brand-100 p-1">
              {(["2d", "3d"] as const).map((m) => (
                <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}
                  className={cn("min-h-12 min-w-12 rounded-lg px-3 font-medium", mode === m && "bg-white ring-1 ring-inset ring-brand-700")}>{t(`learn.view${m}`)}</button>
              ))}
            </div>
          </div>
          {ref ? <HandViewer points={ref.mano} mode={mode} mirrored={left} label={`${t("learn.viewer")}: ${L}`} /> : <p>{t("common.loading")}</p>}
          <p className="text-sm text-muted">{mode === "3d" ? t("learn.rotate") : ""} {left ? t("learn.mirrored") : ""}</p>
        </div>
        <div className="space-y-4">
          {MOTION_LETTERS.has(L) ? (
            <><Badge tone="amber">{t("learn.motion")}</Badge><p>{t("learn.notChecked")}</p></>
          ) : (
            <Link to="/practice/letters" search={{ letter: L }} className={buttonVariants({ size: "lg" })}>{t("learn.practice")}</Link>
          )}
          {hint && <Notice><strong>{t("learn.tips")}: </strong>{t(`practice.hint.${hint}`)}</Notice>}
        </div>
      </div>
    </div>
  );
}
