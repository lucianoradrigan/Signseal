import { LogOffer } from "./LogSettings";
import { NewVersion } from "./NewVersion";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Menu, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCatalog } from "@/lib/catalog";
import { PACKAGE } from "@/lib/config";
import { fade } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** secciones: Spelling (alfabeto, palabras deletreadas y práctica con cámara), Numbers (aprender a contar), Words (diccionario), Sentences (texto a ASL, en borrador). Settings va aparte, como engranaje */
const NAV = [
  { to: "/spelling", label: "Spelling", match: /^\/(spelling|practice\/(letters|speed|spell)|learn)/ },
  { to: "/numbers", label: "Numbers", match: /^\/numbers/ },
  { to: "/words", label: "Words", match: /^\/(words|dictionary|practice\/words)/ },
  { to: "/sentences", label: "Sentences", match: /^\/(sentences|look-up)/ },
  { to: "/progress", label: "Progress", match: /^\/progress/ },
] as const;

export function Layout() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: cat } = useCatalog();
  const main = useRef<HTMLElement>(null), from = useRef(path);
  useEffect(() => { setOpen(false); if (from.current !== path) { from.current = path; fade(main.current); } }, [path]);
  // `wide`: el menú de escritorio, donde Settings es solo el engranaje; en el del celular lleva también la palabra
  const links = (wide: boolean) => (
    <>
      {NAV.map((n) => {
        const on = n.match.test(path);
        return (
          <Link key={n.to} to={n.to} className={cn("flex min-h-12 items-center rounded-xl px-4 font-medium text-brand-950 hover:bg-brand-100 md:max-lg:px-3", on && "bg-brand-100")}
            aria-current={on ? "page" : undefined} activeOptions={{ exact: true }}>{n.label}</Link>
        );
      })}
      {cat?.ncEnabled && (
        <Link to="/labs/turns" className="flex min-h-12 items-center rounded-xl px-4 font-medium text-brand-950 hover:bg-brand-100 md:max-lg:px-3"
          activeProps={{ className: "bg-brand-100", "aria-current": "page" }}>{t("nav.labs")}</Link>
      )}
      <Link to="/settings" aria-label={t("nav.settings")} title={wide ? t("nav.settings") : undefined} activeProps={{ className: "bg-brand-100", "aria-current": "page" }}
        className={cn("flex items-center rounded-xl font-medium text-brand-950 hover:bg-brand-100", wide ? "h-12 w-12 shrink-0 justify-center" : "min-h-12 gap-3 px-4")}>
        <Settings aria-hidden className="h-6 w-6" />{!wide && t("nav.settings")}
      </Link>
    </>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="skip-link">{t("app.skip")}</a>
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
          <Link to="/" className="flex min-h-12 items-center gap-2 text-heading text-brand-900" aria-label={`${t("app.name")} — ${t("nav.home")}`}>
            <img src="/favicon.svg" alt="" width={32} height={32} /> {t("app.name")}
          </Link>
          <nav aria-label="Main" className="hidden gap-1 md:flex">{links(true)}</nav>
          <button className="inline-flex h-12 w-12 items-center justify-center rounded-xl md:hidden" aria-expanded={open}
            aria-controls="mobile-nav" aria-label={t("nav.menu")} onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
        <nav id="mobile-nav" aria-label="Main" className={cn("flex-col gap-1 px-4 pb-3 md:hidden", open ? "animate-panel flex" : "hidden")}>{links(false)}</nav>
      </header>
      <main ref={main} id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 lg:py-8"><LogOffer /><Outlet /></main>
      <footer className="border-t border-line bg-paper">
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
      <NewVersion />
    </div>
  );
}
