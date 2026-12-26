/** Avisa si el servidor ya entrega otra versión: una pestaña que queda abierta no se actualiza sola, aunque se cambie de sección. */
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { entryOf } from "@/lib/version";
import { Button } from "./ui/button";

/** lo mínimo entre dos consultas */
const EVERY_MS = 60_000;
export function NewVersion() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const mine = entryOf(document.documentElement.outerHTML);
    if (!mine || ready) return;                                            // con `pnpm dev` no hay archivo con hash
    let last = performance.now();
    // al volver a la pestaña, no con un reloj: durante una práctica no se pide nada
    const look = async () => {
      if (document.hidden || performance.now() - last < EVERY_MS) return;
      last = performance.now();
      const now = await fetch("/", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : ""), () => "").then(entryOf);
      if (now && now !== mine) setReady(true);
    };
    document.addEventListener("visibilitychange", look); window.addEventListener("focus", look);
    return () => { document.removeEventListener("visibilitychange", look); window.removeEventListener("focus", look); };
  }, [ready]);
  if (!ready) return null;
  return (
    <div role="status" data-testid="new-version" className="animate-panel fixed bottom-4 left-4 z-40 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 rounded-2xl bg-paper p-3 pl-4 shadow-float ring-1 ring-line">
      <p className="font-medium">A new version is ready.</p>
      <Button onClick={() => location.reload()}><RefreshCw aria-hidden className="h-5 w-5" /> Reload</Button>
    </div>
  );
}
