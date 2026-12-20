import { LogOffer } from "./LogSettings";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCatalog } from "@/lib/catalog";
import { PACKAGE } from "@/lib/config";
import { cn } from "@/lib/utils";

/** secciones: Spelling (alfabeto, palabras deletreadas y práctica con cámara), Words (diccionario), Sentences (pendiente) */
const NAV = [
  { to: "/spelling", label: "Spelling", match: /^\/(spelling|practice\/(letters|speed|spell)|learn)/ },
  { to: "/words", label: "Words", match: /^\/(words|dictionary|practice\/words)/ },
  { to: "/sentences", label: "Sentences", match: /^\/(sentences|look-up)/ },
  { to: "/progress", label: "Progress", match: /^\/progress/ },
  { to: "/settings", label: "Settings", match: /^\/settings/ },
] as const;

export function Layout() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: cat } = useCatalog();
  useEffect(() => setOpen(false), [path]);
  const links = (
    <>
      {NAV.map((n) => {
        const on = n.match.test(path);
        return (
          <Link key={n.to} to={n.to} className={cn("flex min-h-12 items-center rounded-xl px-4 font-medium text-teal-950 hover:bg-teal-100", on && "bg-teal-100")}
            aria-current={on ? "page" : undefined} activeOptions={{ exact: true }}>{n.label}</Link>
        );
      })}
      {cat?.ncEnabled && (
        <Link to="/labs/turns" className="flex min-h-12 items-center rounded-xl px-4 font-medium text-teal-950 hover:bg-teal-100"
          activeProps={{ className: "bg-teal-100", "aria-current": "page" }}>{t("nav.labs")}</Link>
      )}
    </>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="skip-link">{t("app.skip")}</a>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
          <Link to="/" className="flex min-h-12 items-center gap-2 text-xl font-semibold text-teal-900" aria-label={`${t("app.name")} — ${t("nav.home")}`}>
            <img src="/favicon.svg" alt="" width={32} height={32} /> {t("app.name")}
          </Link>
          <nav aria-label="Main" className="hidden gap-1 md:flex">{links}</nav>
          <button className="inline-flex h-12 w-12 items-center justify-center rounded-xl md:hidden" aria-expanded={open}
            aria-controls="mobile-nav" aria-label={t("nav.menu")} onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
        <nav id="mobile-nav" aria-label="Main" className={cn("flex-col gap-1 px-4 pb-3 md:hidden", open ? "flex" : "hidden")}>{links}</nav>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 lg:py-10"><LogOffer /><Outlet /></main>
      <footer className="border-t border-black/5 bg-white/60">
        <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-sm text-muted">
          <p>{t("footer.privacy")}</p>
          <p>{t("footer.letters")}</p>
          {cat?.ncEnabled && <p>{t("footer.nc")}</p>}
          <p>
            <a className="underline underline-offset-2" href={`/artifacts/${PACKAGE}/LICENSES.md`}>{t("footer.licenses")}</a>
            {" · "}{t("footer.version", { pkg: PACKAGE })}
          </p>
        </div>
      </footer>
    </div>
  );
}
