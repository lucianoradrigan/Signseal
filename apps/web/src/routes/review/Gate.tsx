/** Entrada al modo supervisión: clave, seudónimo y dominio de ASL. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { AUTHOR, checkKey, savedKey, savedWho, type Session } from "./api";

export const BOX = "w-full rounded-xl border border-[#77708c] bg-white px-3 text-base";
export function Gate({ onOpen, onOff, changing }: { onOpen: (s: Session) => void; onOff: () => void; /** ya estaba dentro: solo cambia quién revisa */ changing: boolean }) {
  const who = savedWho();
  const [key, setKey] = useState(savedKey), [author, setAuthor] = useState(who?.author ?? ""), [fluent, setFluent] = useState<boolean | null>(who?.fluent ?? null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const badName = !!author && !AUTHOR.test(author);
  const enter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!AUTHOR.test(author) || fluent === null || !key) { setError(!key ? "Type the review key." : !AUTHOR.test(author) ? "Choose a pseudonym: 2 to 32 lowercase letters, digits or hyphens." : "Tell us if you are fluent in ASL."); return; }
    setBusy(true); const r = await checkKey(key); setBusy(false);
    if (r === "ok") onOpen({ key, author, fluent }); else if (r === "off") onOff(); else setError(r === "bad" ? "This review key is not valid." : "The review server is not answering. Check that it is running and try again.");
  };
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl font-semibold">{changing ? "Who is reviewing?" : "Review signs"}</h1>
      <p className="text-muted">Watch how the 3D signer makes each letter and word, and write down what should change. Everything stays on this computer. The camera is not used.</p>
      <form className="space-y-5" onSubmit={enter} noValidate data-testid="review-gate">
        <label className="block max-w-sm"><span className="mb-1 block font-medium">Review key</span>
          <input type="password" autoComplete="off" required value={key} onChange={(e) => setKey(e.target.value)} className={`${BOX} min-h-12`} data-testid="review-key" /></label>
        <label className="block max-w-sm"><span className="mb-1 block font-medium">Pseudonym (not your name or e-mail)</span>
          <input value={author} autoComplete="off" required onChange={(e) => setAuthor(e.target.value.trim().toLowerCase())} className={`${BOX} min-h-12`} data-testid="review-author" aria-invalid={badName} aria-describedby="review-author-help" />
          <span id="review-author-help" className="text-sm text-muted">2 to 32 lowercase letters, digits or hyphens. Use the same one every time: you can only edit your own reviews.</span></label>
        <fieldset><legend className="mb-1 font-medium">Are you fluent in ASL?</legend>
          <div className="flex flex-wrap gap-2">
            {([[true, "Yes", "yes"], [false, "No", "no"]] as const).map(([v, l, id]) => (
              <label key={id} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl px-4 ring-1 ring-[#77708c]"><input type="radio" name="fluent" checked={fluent === v} onChange={() => setFluent(v)} className="h-5 w-5 accent-brand-700" data-testid={`fluent-${id}`} />{l}</label>
            ))}
          </div>
          <p className="mt-1 text-sm text-muted">Only this yes or no is saved. A sign counts as validated only when someone fluent in ASL approves it.</p>
        </fieldset>
        {error && <Notice role="alert" tone="rose">{error}</Notice>}
        <Button type="submit" disabled={busy} data-testid="review-enter">{busy ? "Checking…" : "Start reviewing"}</Button>
      </form>
    </div>
  );
}
