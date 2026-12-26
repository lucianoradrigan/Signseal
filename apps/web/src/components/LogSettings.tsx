import { Link } from "@tanstack/react-router";
import { Download, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { clearLog, downloadLog, listAttempts } from "@/lib/attemptLog";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Card, Notice, Switch } from "./ui/card";

/** Número de intentos guardados (se actualiza con el evento "signseal-log"). */
export function useLogCount() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const f = () => { listAttempts().then((a) => setN(a.length)).catch(() => setN(0)); };
    f(); window.addEventListener("signseal-log", f);
    return () => window.removeEventListener("signseal-log", f);
  }, []);
  return n;
}

/** Ajustes del registro de intentos (I2.6): desactivado por defecto; landmarks aparte; exportar; borrar todo. */
export function LogSettings() {
  const s = useSettings();
  const n = useLogCount();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <Card className="space-y-4" data-testid="log-settings">
      <div className="flex items-start justify-between gap-4">
        <div><label htmlFor="log-attempts" className="text-heading">Save attempt logs on this device to help improve SignSeal</label>
          <p className="text-sm text-muted">Each practice result is saved in this browser only: mode, target, result, the model's top 5 guesses, timings, device and versions. Nothing is uploaded. You decide if you export the file and give it to someone.</p></div>
        <Switch id="log-attempts" checked={s.logAttempts} onChange={s.setLogAttempts} label="Save attempt logs" />
      </div>
      {s.logAttempts && (
        <div className="flex items-start justify-between gap-4 border-t border-line pt-3">
          <div><label htmlFor="log-landmarks" className="font-semibold">Also save tracking points (landmarks)</label>
            <p className="text-sm text-muted">The points of your hands, body <strong>and face</strong> for each attempt (no video, no images). They let a developer replay the attempt as a stick figure. They can still describe how you move and your face shape.</p></div>
          <Switch id="log-landmarks" checked={s.logLandmarks} onChange={s.setLogLandmarks} label="Save landmarks" />
        </div>
      )}
      <p className="text-sm tabular-nums" data-testid="log-count">{n === null ? "…" : `${n} attempt${n === 1 ? "" : "s"} saved on this device.`}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!n || busy} onClick={async () => { setBusy(true); try { await downloadLog(); } finally { setBusy(false); } }} data-testid="log-export">
          <Download aria-hidden className="h-4 w-4" /> Export .signseal-log.zip</Button>
        {!confirm ? <Button variant="ghost" disabled={!n} onClick={() => setConfirm(true)}><Trash2 aria-hidden className="h-4 w-4" /> Delete all logs</Button>
          : <Button variant="danger" onClick={async () => { await clearLog(); setConfirm(false); }} data-testid="log-delete">Yes, delete {n} attempts</Button>}
      </div>
    </Card>
  );
}

/** ?debug=1 ofrece activar el registro (sin activarlo solo). */
export function LogOffer() {
  const s = useSettings();
  const [hide, setHide] = useState(false);
  if (hide || s.logAttempts || new URLSearchParams(location.search).get("debug") !== "1") return null;
  return (
    <Notice tone="teal" className="flex flex-wrap items-center gap-3" data-testid="log-offer">
      <span className="flex-1">Debug mode: do you want to save attempt logs on this device? <Link to="/settings" className="underline">What is saved</Link></span>
      <Button onClick={() => s.setLogAttempts(true)}>Turn on</Button>
      <Button variant="ghost" onClick={() => setHide(true)}>Not now</Button>
    </Notice>
  );
}
