import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/card";
import { usePlatformSigns } from "@/lib/lifeprint";
import { useLimitations } from "@/lib/signs";

export default function Dictionary() {
  const { t } = useTranslation();
  const plat = usePlatformSigns(), data = plat?.all, isLoading = !plat;
  const lim = useLimitations().data;
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((x) => !s || x.glosa.toLowerCase().includes(s) || x.variantes_de_glosa.some((v) => v.toLowerCase().includes(s)))
      .sort((a, b) => a.glosa.localeCompare(b.glosa));
  }, [data, q]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">{t("dictionary.title")}</h1>
      <label className="block max-w-md">
        <span className="mb-1 block font-medium">{t("dictionary.search")}</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="min-h-12 w-full rounded-xl border border-black/15 bg-white px-4 text-base" />
      </label>
      <p aria-live="polite" className="text-sm text-muted">{isLoading ? t("common.loading") : t("dictionary.results", { n: list.length })}</p>
      {!isLoading && list.length === 0 && <p>{t("dictionary.noResults")}</p>}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((s) => (
          <li key={s.sign_id}>
            <Link to="/dictionary/$signId" params={{ signId: s.sign_id }} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5 hover:bg-teal-100">
              <span className="text-lg capitalize">{s.glosa}</span>
              {plat?.spelled.has(s.sign_id) && <Badge tone="amber">{t("dictionary.spelled")}</Badge>}
              {lim?.some((l) => l.sign_id === s.sign_id && l.ui_warning) && <Badge tone="amber">{t("dictionary.limitation")}</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
