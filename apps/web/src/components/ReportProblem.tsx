import { Flag } from "lucide-react";
import { useState } from "react";
import { reportProblem } from "@/lib/attemptLog";
import { Button } from "./ui/button";

const KINDS = [["app_wrong", "The app was wrong"], ["i_did_wrong", "I did it wrong"], ["other", "Other"]] as const;

export interface Reportable { id: string; label: string }
/** "Report a problem" (I2.6): anota el intento guardado. Solo aparece si el registro está activado (hay id). Con `choices`, la persona elige cuál; se ofrece `attemptId`. */
export function ReportProblem({ attemptId, choices = [], which = "Which letter?" }: { attemptId: string | null; choices?: Reportable[]; which?: string }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number][0] | null>(null);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  if (!attemptId) return null;
  if (sent) return <p className="text-sm text-muted" role="status">Thanks. Your note is saved with this attempt on this device.</p>;
  if (!open) return <Button variant="ghost" onClick={() => setOpen(true)} data-testid="report-problem"><Flag aria-hidden className="h-4 w-4" /> Report a problem</Button>;
  return (
    <form className="space-y-2 rounded-xl bg-white/70 p-3 ring-1 ring-line" data-testid="report-form"
      onSubmit={async (e) => { e.preventDefault(); if (!kind) return; await reportProblem(chosen ?? attemptId, kind, comment); setSent(true); }}>
      {choices.length > 1 && (
        <label className="block text-sm font-semibold">{which}
          <select value={chosen ?? attemptId} onChange={(e) => setChosen(e.target.value)} className="mt-1 block min-h-12 rounded-lg border border-field bg-card px-3 text-base font-normal" data-testid="report-which">
            {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select></label>
      )}
      <fieldset className="flex flex-wrap gap-2"><legend className="mb-1 text-sm font-semibold">What happened?</legend>
        {KINDS.map(([k, l]) => (
          <label key={k} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-field px-3">
            <input type="radio" name="report-kind" value={k} checked={kind === k} onChange={() => setKind(k)} data-testid={`report-${k}`} />{l}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">Comment (optional)
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-field p-2" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!kind} data-testid="report-send">Save note</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
