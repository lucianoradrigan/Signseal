import { useEffect, useMemo, useState } from "react";
import { lastAvatarError } from "@/lib/avatarStatus";
import { Badge, Card } from "@/components/ui/card";
import { LanQr } from "@/components/LanQr";
import { useCatalog } from "@/lib/catalog";
import { APP_VERSION } from "@/lib/config";
import { useHealth } from "@/lib/health";
import { browserSupport, canPractice } from "@/lib/support";
import { MB } from "@/lib/utils";

const Row = ({ k, v, ok, id }: { k: string; v: string; ok?: boolean; id?: string }) => (
  <div className="flex items-center justify-between gap-4 border-b border-black/5 py-2" data-testid={id}>
    <dt>{k}</dt>
    <dd className="flex items-center gap-2 text-right font-mono text-sm">{v}{ok !== undefined && <Badge tone={ok ? "moss" : "rose"}>{ok ? "OK" : "No"}</Badge>}</dd>
  </div>
);

/** Diagnóstico local: versiones, modos, NC, soporte del navegador y caché de modelos. */
export default function Status() {
  const { data: cat } = useCatalog();
  const { data: health, isPending } = useHealth();
  const s = useMemo(browserSupport, []);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold">Status</h1>
      <p className={canPractice(s) ? "text-moss-700" : "text-rose-700"} data-testid="status-summary">
        {canPractice(s) ? "This browser can run SignSeal practice." : "This browser cannot run camera practice (see the red items)."}
      </p>
      <Card><h2 className="mb-2 text-xl font-semibold">Versions</h2><dl>
        <Row k="App" v={APP_VERSION} />
        <Row k="Model package" v={cat ? `${cat.index.package} (${cat.manifest.version})` : "…"} />
        <Row k="Preprocessing" v={cat?.manifest.preproc_version ?? "…"} />
        <Row k="API" v={isPending ? "…" : health ? `${health.version} · online` : "offline (static mode)"} ok={isPending ? undefined : !!health} id="status-api" />
        <Row k="Non-commercial modes (words, Labs)" v={cat ? (cat.ncEnabled ? "enabled" : "disabled") : "…"} id="status-nc" />
        <Row k="Research capture" v={health?.capture_enabled ? "enabled" : "disabled"} />
      </dl></Card>
      <Card><h2 className="mb-2 text-xl font-semibold">Browser</h2><dl>
        <Row k="Secure context (https or localhost)" v={String(s.secure)} ok={s.secure} />
        <Row k="Cross-origin isolated" v={String(s.isolated)} ok={s.isolated} id="status-isolated" />
        <Row k="WebAssembly SIMD" v={String(s.simd)} ok={s.simd} />
        <Row k="WebAssembly threads" v={s.threads ? `yes (${Math.min(4, Math.floor(s.cores / 2))} threads)` : "no (slower)"} ok={s.threads} />
        <Row k="Camera API" v={String(s.camera)} ok={s.camera} />
        <Row k="WebGL 2 (3D figure)" v={String(s.webgl2)} ok={s.webgl2} />
        <Row k="IndexedDB (progress, logs)" v={String(s.indexedDB)} ok={s.indexedDB} />
        <Row k="CPU cores · memory" v={`${s.cores} · ${s.memoryGB ?? "?"} GB`} />
      </dl></Card>
      <Card><h2 className="mb-2 text-xl font-semibold">Models on this device</h2><dl>
        {cat ? (["letters", "words", "turns"] as const).filter((m) => m === "letters" || cat.ncEnabled).map((m) => (
          <Row key={m} k={`${m[0].toUpperCase()}${m.slice(1)}`} v={`${cat.modes[m].cached ? "downloaded" : "not downloaded"} · ${MB(cat.modes[m].size.br)} MB`}
            ok={cat.modes[m].cached} id={`status-cache-${m}`} />
        )) : <p>…</p>}
      </dl></Card>
      <AvatarsCard />
      <LanQr />
      <p className="break-all text-xs text-muted">{s.userAgent}</p>
    </div>
  );
}

/** I3.1 (D-I3.1-04): avatares 3D — listado en index.json, el servidor los entrega (HEAD), versión y último error. */
function AvatarsCard() {
  const [rows, setRows] = useState<{ id: string; ok: boolean; v: string }[] | null>(null);
  const err = useMemo(lastAvatarError, []);
  useEffect(() => {
    void (async () => {
      try {
        const r = await fetch("/avatars/index.json", { cache: "no-cache" });
        if (!r.ok) throw new Error(`index.json: HTTP ${r.status}`);
        const list = ((await r.json()).avatars ?? []) as { id: string; file: string; sha256?: string; bytes?: number }[];
        setRows(await Promise.all(list.map(async (a) => {
          try {
            const h = await fetch(`/avatars/${a.file}`, { method: "HEAD", cache: "no-cache" });
            const len = Number(h.headers.get("content-length") ?? 0);
            const ok = h.ok && (!a.bytes || !len || len === a.bytes);
            return { id: a.id, ok, v: `${h.ok ? "available" : `HTTP ${h.status}`} · ${MB(a.bytes ?? len)} MB · v${(a.sha256 ?? "?").slice(0, 8)}${h.ok && !ok ? " · size mismatch" : ""}` };
          } catch (e) { return { id: a.id, ok: false, v: `error: ${e instanceof Error ? e.message : e}` }; }
        })));
      } catch (e) { setRows([{ id: "index", ok: false, v: `error: ${e instanceof Error ? e.message : e}` }]); }
    })();
  }, []);
  return (
    <Card><h2 className="mb-2 text-xl font-semibold">3D signers</h2><dl>
      {rows ? rows.map((r) => <Row key={r.id} k={r.id === "woman" ? "Woman" : r.id === "man" ? "Man" : r.id} v={r.v} ok={r.ok} id={`status-avatar-${r.id}`} />) : <p>…</p>}
      <Row k="Last load error on this device" v={err ? `${err.id}: ${err.message} (${new Date(err.at).toLocaleString()})` : "none"} ok={!err} id="status-avatar-error" />
    </dl></Card>
  );
}
