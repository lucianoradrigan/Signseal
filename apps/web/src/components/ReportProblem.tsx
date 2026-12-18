import { Flag } from "lucide-react";
import { useState } from "react";
import { reportProblem } from "@/lib/attemptLog";
import { Button } from "./ui/button";

const KINDS = [["app_wrong", "The app was wrong"], ["i_did_wrong", "I did it wrong"], ["other", "Other"]] as const;

/** "Report a problem" (I2.6): anota el intento guardado. Solo aparece si el registro está activado (hay id). */
export function ReportProblem({ attemptId }: { attemptId: string | null }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<(typeof KINDS)[number][0] | null>(null);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  if (!attemptId) return null;
  if (sent) return <p className="text-sm text-muted" role="status">Thanks. Your note is saved with this attempt on this device.</p>;
  if (!open) return <Button variant="ghost" onClick={() => setOpen(true)} data-testid="report-problem"><Flag aria-hidden className="h-4 w-4" /> Report a problem</Button>;
  return (
    <form className="space-y-2 rounded-xl bg-white/70 p-3 ring-1 ring-black/10" data-testid="report-form"
      onSubmit={async (e) => { e.preventDefault(); if (!kind) return; await reportProblem(attemptId, kind, comment); setSent(true); }}>
      <fieldset className="flex flex-wrap gap-2"><legend className="mb-1 text-sm font-semibold">What happened?</legend>
        {KINDS.map(([k, l]) => (
          <label key={k} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-black/15 px-3">
            <input type="radio" name="report-kind" value={k} checked={kind === k} onChange={() => setKind(k)} data-testid={`report-${k}`} />{l}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">Comment (optional)
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-black/15 p-2" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!kind} data-testid="report-send">Save note</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
