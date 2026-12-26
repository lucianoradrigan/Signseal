/**
 * /replay (I2.6): abre un .signseal-log.zip exportado y reproduce los landmarks de cada intento como figura o esqueleto.
 * Todo ocurre en este navegador: el archivo no se sube.
 */
import { useMemo, useState } from "react";
import type { Attempt, LogExport } from "@/lib/attemptLog";
import { type PlayerClip, SignPlayer } from "@/components/SignPlayer";
import { Card, Notice } from "@/components/ui/card";
import { unzipStored } from "@/lib/zip";
import { cn } from "@/lib/utils";

export default function Replay() {
  const [doc, setDoc] = useState<LogExport | null>(null);
  const [files, setFiles] = useState<Record<string, Uint8Array>>({});
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<Attempt | null>(null);
  const open = async (f: File) => {
    try {
      const z = unzipStored(new Uint8Array(await f.arrayBuffer()));
      const d = JSON.parse(new TextDecoder().decode(z["signseal-log.json"])) as LogExport;
      if (d.schema !== "signseal-attempt-log/1") throw new Error(`unknown schema ${d.schema}`);
      setDoc(d); setFiles(z); setErr(null); setSel(null);
    } catch (e) { setErr(String(e)); }
  };
  const clips = useMemo<PlayerClip[]>(() => {
    const lm = sel?.landmarks; if (!lm) return [];
    const b = files[lm.file]; if (!b) return [];
    const copy = new Uint8Array(b); // alineado a 4 bytes
    return [{ label: `${sel!.mode} · ${sel!.target_label ?? sel!.target ?? ""} · ${sel!.result}`, kind: "sign", frames: new Float32Array(copy.buffer), aspect: lm.width && lm.height ? lm.width / lm.height : undefined, fps: lm.fps }];
  }, [sel, files]);
  return (
    <div className="space-y-6">
      <h1 className="text-title">Replay an attempt log</h1>
      <p className="text-muted">Open a <code>.signseal-log.zip</code> exported from Settings. The file stays in this browser.</p>
      <label className="block"><span className="sr-only">Log file</span>
        <input type="file" className="block w-full text-base text-muted file:mr-3 file:min-h-12 file:cursor-pointer file:rounded-xl file:border-2 file:border-solid file:border-brand-900 file:bg-paper file:px-4 file:font-medium file:text-brand-900 hover:file:bg-brand-100" accept=".zip,application/zip" onChange={(e) => e.target.files?.[0] && void open(e.target.files[0])} data-testid="replay-file" /></label>
      {err && <Notice role="alert" tone="rose">{err}</Notice>}
      {doc && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card className="max-h-[70vh] space-y-1 overflow-auto">
            <p className="text-sm text-muted">{doc.attempts.length} attempts · app {doc.app_version} · {doc.package}</p>
            <ul>
              {doc.attempts.map((a) => (
                <li key={a.id}>
                  <button disabled={!a.landmarks} onClick={() => setSel(a)} className={cn("w-full rounded-lg px-2 py-2 text-left text-sm disabled:opacity-50", sel?.id === a.id && "bg-teal-100")}>
                    <span className="font-semibold">{a.mode}</span> {a.target_label ?? a.target ?? ""} → {a.result}{a.other ? ` (${a.other})` : ""}
                    {a.report && <span className="ml-1 text-amber-800">· reported: {a.report.kind}</span>}
                    {!a.landmarks && <span className="ml-1 text-muted">· no landmarks</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <div>{clips.length > 0 ? <SignPlayer clips={clips} mirrored={false} /> : <p className="text-muted">Pick an attempt with landmarks.</p>}</div>
        </div>
      )}
    </div>
  );
}
