/** Escribir una corrección o la nota de un "Not sure". Lo único obligatorio es el texto; se guarda solo. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReviewContext } from "@signseal/contracts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Draft } from "./draft";
import { LIMIT } from "./draft";
import { BOX } from "./Gate";

export const PART = { handshape: "Handshape", palm_orientation: "Palm orientation", location: "Location", movement: "Movement", face: "Face", timing: "Timing" } as const;
export const HAND = { right: "Right hand", left: "Left hand", both: "Both hands" } as const;
export const SEVERITY = { high: "High: it reads as something else", medium: "Medium: understood, but wrong", low: "Low: a detail" } as const;
const VIEW = { body: "whole body", front: "front view", side: "side view", palm: "palm view", back: "back view", top: "top view" } as const;
export const describe = (c: ReviewContext) => [c.avatar ? (c.avatar === "woman" ? "Woman" : "Man") : "signer not known", c.frames ? (c.frames.from === c.frames.to ? `frame ${c.frames.from}` : `frames ${c.frames.from} to ${c.frames.to}`) : "whole sign", c.speed && `${c.speed}×`, c.view && VIEW[c.view], c.mirror && "mirrored"].filter(Boolean).join(" · ");

const SAVE = { empty: "", pending: "Not saved yet…", saving: "Saving…", saved: "Saved" } as const;
function Choice<T extends string>({ label, value, options, onChange, id }: { label: string; value: T | null; options: Record<T, string>; onChange: (v: T | null) => void; id: string }) {
  return (
    <label className="block min-w-44 flex-1 text-sm font-medium">{label}
      <select value={value ?? ""} onChange={(e) => onChange((e.target.value || null) as T | null)} className={`${BOX} mt-1 min-h-11 font-normal`} data-testid={id}>
        <option value="">Not specified</option>{(Object.entries(options) as [T, string][]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}

export function CorrectionForm({ draft, now, onClose, onDiscard }: { draft: Draft; /** lo que se está viendo en este momento */ now: () => ReviewContext | null; onClose: () => void; onDiscard: () => void }) {
  useSyncExternalStore(draft.subscribe, draft.snapshot);
  const box = useRef<HTMLTextAreaElement>(null), [asked, setAsked] = useState(false), [missing, setMissing] = useState(false);
  useEffect(() => { box.current?.focus(); }, [draft]);
  const f = draft.fields, note = f.verdict === "not_sure", c = f.context;
  const attach = (extend: boolean) => {
    const n = now(); if (!n) return;
    const at = n.frames ?? null, was = c.frames;
    draft.update({ context: extend && at && was && n.avatar === c.avatar ? { ...c, frames: { from: Math.min(was.from, at.from), to: Math.max(was.to, at.to) } } : n });
  };
  const done = async () => {
    if (!draft.valid) { setMissing(true); box.current?.focus(); return; }
    if (await draft.flush()) onClose();
  };
  return (
    <Card className="space-y-4" role="group" aria-label={note ? "Note" : "Correction"} data-testid="correction-form" data-state={draft.state}>
      <label className="block font-medium">{note ? "What makes you unsure? (optional)" : "What should change?"}
        <textarea ref={box} value={f.text} rows={3} maxLength={LIMIT} required={!note} aria-invalid={missing && !draft.valid} aria-describedby="correction-help" data-testid="correction-text"
          onChange={(e) => draft.update({ text: e.target.value })} className={`${BOX} mt-1 py-2 font-normal`} />
      </label>
      <p id="correction-help" className={missing && !draft.valid ? "text-sm font-medium text-bad-700" : "text-sm text-muted"}>{missing && !draft.valid ? "Write what should change, or discard this correction." : "In English or Spanish, in your own words. It saves by itself."}</p>
      {!note && <div className="flex flex-wrap gap-3">
        <Choice label="Part (optional)" value={f.part} options={PART} onChange={(part) => draft.update({ part })} id="correction-part" />
        <Choice label="Hand (optional)" value={f.hand} options={HAND} onChange={(hand) => draft.update({ hand })} id="correction-hand" />
        <Choice label="How serious (optional)" value={f.severity} options={SEVERITY} onChange={(severity) => draft.update({ severity })} id="correction-severity" />
      </div>}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <p className="mr-2"><span className="font-medium">Attached:</span> <span data-testid="correction-context">{describe(c)}</span></p>
        <Button variant="secondary" className="min-h-11 px-3 text-sm" onClick={() => attach(false)} data-testid="attach-now">Use what I see now</Button>
        {c.frames && <Button variant="secondary" className="min-h-11 px-3 text-sm" onClick={() => attach(true)} data-testid="attach-range">Extend to this frame</Button>}
        {c.frames && <Button variant="secondary" className="min-h-11 px-3 text-sm" onClick={() => draft.update({ context: { ...c, frames: null } })}>Whole sign</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void done()} data-testid="correction-done">Done</Button>
        {!asked ? <Button variant="ghost" onClick={() => (draft.id || draft.valid ? setAsked(true) : onDiscard())} data-testid="correction-discard">{draft.id ? "Delete" : "Discard"}</Button>
          : <span className="flex flex-wrap items-center gap-2" role="group" aria-label="Delete this text?"><span className="text-sm font-medium">Delete this text?</span>
            <Button variant="danger" autoFocus onClick={onDiscard} data-testid="correction-discard-yes">Delete</Button><Button variant="ghost" onClick={() => { setAsked(false); box.current?.focus(); }}>Keep it</Button></span>}
        <p role="status" className="text-sm text-muted" data-testid="save-state">{draft.state === "error" ? "" : SAVE[draft.state]}</p>
      </div>
      {draft.state === "error" && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-rose-100 px-4 py-3 text-rose-700" data-testid="save-error">
        <p className="flex-1"><strong>Not saved.</strong> {draft.error} Your text is kept in this browser.</p>
        {draft.conflict ? <Button variant="outline" onClick={() => void draft.asNew()}>Save as a new correction</Button> : <Button variant="outline" onClick={() => void draft.flush()} data-testid="save-retry">Try again</Button>}
      </div>}
    </Card>
  );
}
