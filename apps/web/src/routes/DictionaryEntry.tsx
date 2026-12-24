import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NcBadge } from "@/components/NcBadge";
import { TemplatePlayer } from "@/components/TemplatePlayer";
import { buttonVariants } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { isLp, lpSource, usePlatformSigns } from "@/lib/lifeprint";
import { useLimitations } from "@/lib/signs";
import { useSettings } from "@/store/settings";

export default function DictionaryEntry() {
  const { t } = useTranslation();
  const { signId } = useParams({ strict: false }) as { signId: string };
  const { data: cat } = useCatalog();
  const plat = usePlatformSigns();
  const sign = plat?.all.find((s) => s.sign_id === signId);
  const lpe = plat?.byId.get(signId), spelled = !!plat?.spelled.has(signId);
  const lim = useLimitations().data?.find((l) => l.sign_id === signId && l.ui_warning);
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const detail = useQuery({ queryKey: ["api", "sign", signId], retry: false, enabled: !isLp(signId),
    queryFn: async () => { const r = await fetch(`/api/v1/signs/${encodeURIComponent(signId)}`); if (!r.ok) throw new Error(String(r.status)); return r.json(); } });
  if (!sign) return <p>{t("common.loading")}</p>;
  const ph = detail.data?.fonologia;
  return (
    <div className="space-y-6">
      <Link to="/dictionary" className={buttonVariants({ variant: "ghost" })}><ChevronLeft aria-hidden />{t("dictionary.title")}</Link>
      <h1 className="font-display text-5xl font-semibold capitalize text-teal-900">{sign.glosa}</h1>
      <p className="text-sm text-muted">{sign.variantes_de_glosa.join(" · ")}</p>
      <div className="grid gap-6 lg:grid-cols-2">
        {lpe && (
          <section className="space-y-2"><Link to="/look-up" search={{ q: sign.glosa }} className={buttonVariants({ size: "lg" })} data-testid="watch-avatar">Watch on the avatar</Link>
            <p className="text-sm text-muted">Motion extracted from {lpSource(lpe)}, used here as a local reference only.</p></section>
        )}
        {spelled && (
          <section className="space-y-2"><Notice tone="amber"><span data-testid="no-sign">{t("dictionary.noSign")}</span></Notice>
            <Link to="/look-up" search={{ q: sign.glosa }} className={buttonVariants({ size: "lg" })} data-testid="watch-avatar">{t("dictionary.watchSpelled")}</Link></section>
        )}
        {!lpe && !spelled && sign.plantilla && cat && (
          <section aria-labelledby="tpl"><h2 id="tpl" className="mb-2 text-xl font-semibold">{t("dictionary.template")}</h2>
            <TemplatePlayer url={`/artifacts/${cat.index.package}/datos/${sign.plantilla}`} mirrored={mirrored} gloss={sign.glosa} /></section>
        )}
        <div className="space-y-4">
          {lim && <Notice tone="amber">{t("practice.limitation", { reason: lim.reason })}</Notice>}
          {cat?.ncEnabled && !spelled && !isLp(sign.sign_id) && (
            <Link to="/practice/words" search={{ sign: sign.sign_id }} className={buttonVariants({ size: "lg" })}>{t("dictionary.practice")}</Link>
          )}
          {cat?.ncEnabled && ph && (
            <Card className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold">{t("dictionary.phonology")}</h2><NcBadge /></div>
              <dl className="grid grid-cols-2 gap-1 text-sm">
                {Object.entries(ph).filter(([, v]) => v !== null && typeof v !== "object").map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{String(v)}</dd></div>))}
              </dl></Card>
          )}
          {detail.data?.derechos && (
            <Card><h2 className="mb-2 text-xl font-semibold">{t("dictionary.rights")}</h2>
              <ul className="space-y-1 text-sm">{Object.entries(detail.data.derechos).map(([k, v]) => <li key={k}><strong>{k}</strong>: {String(v)}</li>)}</ul></Card>
          )}
        </div>
      </div>
    </div>
  );
}
