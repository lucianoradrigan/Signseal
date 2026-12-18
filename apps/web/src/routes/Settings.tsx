import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { clearCache } from "@signseal/vision";
import { LogSettings } from "@/components/LogSettings";
import { NcBadge } from "@/components/NcBadge";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge, Card, Switch } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { cn, MB } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function Settings() {
  const { t } = useTranslation();
  const s = useSettings();
  const { data: cat } = useCatalog();
  const qc = useQueryClient();
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold">{t("settings.title")}</h1>
      <Card className="space-y-3">
        <fieldset>
          <legend className="text-xl font-semibold">{t("settings.hand")}</legend>
          <p className="mb-3 text-sm text-muted">{t("settings.handHelp")}</p>
          <div className="flex gap-2">
            {(["right", "left"] as const).map((h) => (
              <label key={h} className={cn("flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 font-medium",
                s.dominantHand === h ? "border-teal-900 bg-teal-100" : "border-black/10")}>
                <input type="radio" name="hand" className="sr-only" checked={s.dominantHand === h} onChange={() => s.setHand(h)} />
                {t(`settings.${h}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <Link to="/welcome" className="inline-flex min-h-12 items-center text-sm underline underline-offset-2" data-testid="rerun-setup">Run the first-time setup again (hand, camera test)</Link>
      </Card>
      <Card className="flex items-start justify-between gap-4">
        <div><label htmlFor="mirror" className="text-xl font-semibold">{t("settings.mirror")}</label><p className="text-sm text-muted">{t("settings.mirrorHelp")}</p></div>
        <Switch id="mirror" checked={s.mirrorView} onChange={s.setMirror} label={t("settings.mirror")} />
      </Card>
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">{t("settings.download")}</h2>
        <p className="text-sm text-muted">{t("settings.downloadHelp")}</p>
        <table className="w-full text-left text-sm" data-testid="download-sizes">
          <thead><tr><th className="py-1"> </th><th>Brotli</th><th>gzip</th><th> </th></tr></thead>
          <tbody>
            {cat && (["letters", "words", "turns"] as const).filter((m) => m === "letters" || cat.ncEnabled).map((m) => (
              <tr key={m} className="border-t border-black/5">
                <th className="py-2 font-medium">{t(`settings.${m}`)} {m !== "letters" && <NcBadge />}</th>
                <td>{MB(cat.modes[m].size.br)} MB</td><td>{MB(cat.modes[m].size.gzip)} MB</td>
                <td><Badge tone={cat.modes[m].cached ? "moss" : "teal"}>{cat.modes[m].cached ? t("settings.cached") : t("settings.notCached")}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Button variant="outline" onClick={async () => { await clearCache(); await qc.invalidateQueries({ queryKey: ["catalog"] }); }}>{t("settings.clear")}</Button>
      </Card>
      <LogSettings />
      <Card className="flex items-start justify-between gap-4">
        <label htmlFor="debug" className="text-xl font-semibold">{t("settings.debug")}</label>
        <Switch id="debug" checked={s.debug} onChange={s.setDebug} label={t("settings.debug")} />
      </Card>
      <Card className="space-y-2">
        <h2 className="text-xl font-semibold">{t("settings.data")}</h2>
        <p className="text-sm text-muted">{t("settings.dataHelp")}</p>
        <Button variant="danger" onClick={s.reset}>{t("settings.reset")}</Button>
      </Card>
    </div>
  );
}
