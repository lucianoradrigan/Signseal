/**
 * /dev/sentences (solo en desarrollo y fuera del menú): Text to ASL, la misma de Sentences, más las preguntas de la prueba y la prueba a ciegas de las cejas.
 * Las respuestas se guardan en un archivo de esta máquina (`sentenceAnswers.ts`).
 */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SignPlayer } from "@/components/SignPlayer";
import { TextToAsl } from "@/components/TextToAsl";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { useDatos } from "@/lib/catalog";
import type { AlphaEntry } from "@/lib/clips";
import { type AslSentence, translate } from "@/lib/englishToAsl";
import { usePlatformSigns } from "@/lib/lifeprint";
import { BLIND, type Brows, finder, loadTakes, pilotSigners, type Take, unitsOf } from "@/lib/pilot";
import { loadClipLib } from "@/lib/playerPoses";
import { browsOnly, buildSentence } from "@/lib/sentence";
import { useSettings } from "@/store/settings";

const SIGNERS = pilotSigners();

export default function DevSentences() {
  return (
    <div data-testid="dev-sentences">
      <TextToAsl title="Text to ASL" tests={({ s, take, compared }) => <>{s && <Answers key={s.text} s={s} take={take} compared={compared} />}<BlindTest /></>} />
    </div>
  );
}

const ANSWER = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]] as const;
function Answers({ s, take, compared }: { s: AslSentence; take?: Take; compared: boolean }) {
  const avatar = useSettings((x) => x.avatarView), [ok, setOk] = useState(""), [wrong, setWrong] = useState(""), [state, setState] = useState<"" | "saving" | "error" | { file: string }>("");
  useEffect(() => setState(""), [ok, wrong]);
  const save = async () => {
    setState("saving");
    try {
      const r = await fetch("/dev-sentences/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: s.text, gloss: s.gloss.map((g) => g.label).join(" "), avatar, compared: compared && !!take, understood: ok, wrong }) });
      if (!r.ok) throw new Error(String(r.status)); setState((await r.json()) as { file: string });
    } catch { setState("error"); }
  };
  return (
    <Card className="space-y-3" data-testid="answers">
      <fieldset className="space-y-2"><legend className="text-heading">Can you understand it?</legend>
        <div className="flex flex-wrap gap-4">{ANSWER.map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-2"><input type="radio" name="understood" value={v} checked={ok === v} onChange={() => setOk(v)} className="h-5 w-5 accent-brand-700" />{l}</label>)}</div>
      </fieldset>
      <label className="block space-y-1"><span className="font-medium">What looks wrong?</span>
        <textarea value={wrong} onChange={(e) => setWrong(e.target.value)} maxLength={2000} rows={3} className="w-full rounded-xl border border-field bg-white px-3 py-2" data-testid="wrong" /></label>
      <Button onClick={() => void save()} disabled={!ok || state === "saving"} data-testid="save-answers">Save my answers</Button>
      <p role="status" className="text-sm" data-testid="saved">{state === "error" ? "Couldn't save. Your text is still here: try again." : typeof state === "object" ? `Saved on this computer: ${state.file}` : ""}</p>
    </Card>
  );
}

const BROWS: Record<Brows, string> = { up: "Eyebrows up", down: "Eyebrows down", still: "No change" };
/** diez clips sin texto: ¿se notan las cejas? Las respuestas se enseñan solo al final */
function BlindTest() {
  const [on, setOn] = useState(false), [said, setSaid] = useState<Brows[]>([]), [failed, setFailed] = useState(false), n = said.length, item = BLIND[n] as (typeof BLIND)[number] | undefined;
  const plat = usePlatformSigns(), alpha = useDatos<AlphaEntry[]>("alfabeto.json").data, mirrored = useSettings((s) => s.dominantHand) === "left", avatar = useSettings((x) => x.avatarView);
  const takes = useQuery({ queryKey: ["sentence-takes"], queryFn: loadTakes, staleTime: Infinity }).data, lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  const seq = useQuery({ queryKey: ["blind", n], enabled: on && !!item && !!plat && !!takes && !!alpha && !!lib, staleTime: Infinity, retry: false,
    queryFn: async () => { const s = translate(item!.text, finder(plat!, takes!)).sentences[0]; const q = browsOnly(buildSentence(await unitsOf(s, plat!, takes!, alpha!), lib!, []), item!.brows); return { ...q, clips: q.clips.map((c) => ({ ...c, label: "Clip" })) }; } });
  const say = async (b: Brows) => {
    setSaid((x) => [...x, b]);
    const r = await fetch("/dev-sentences/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: `blind ${n + 1}: ${item!.text}`, gloss: item!.brows, avatar, understood: b === item!.brows ? "yes" : "no", wrong: b }) }).catch(() => null);
    if (!r?.ok) setFailed(true);
  };
  return (
    <Card className="space-y-3" data-testid="blind">
      <h2 className="text-heading">Can you see the eyebrows?</h2>
      <p className="text-muted">Ten short clips with no text. Say what the eyebrows do. You see the results at the end.</p>
      {!on && <Button variant="outline" onClick={() => { setOn(true); setSaid([]); setFailed(false); }} data-testid="blind-start">Start the test</Button>}
      {on && item && (
        <div className="space-y-3">
          <p role="status">Clip {n + 1} of {BLIND.length}</p>
          {seq.isError && <Notice role="alert" tone="rose">Couldn't load this clip.</Notice>}
          {seq.data && <SignPlayer key={n} clips={seq.data.clips} sequence={seq.data} mirrored={mirrored} noVideo signers={SIGNERS} />}
          <div className="flex flex-wrap gap-2">{(Object.keys(BROWS) as Brows[]).map((b) => <Button key={b} variant="outline" disabled={!seq.data} onClick={() => void say(b)} data-testid={`blind-${b}`}>{BROWS[b]}</Button>)}</div>
        </div>
      )}
      {on && !item && (
        <div className="space-y-2" data-testid="blind-result">
          <p role="status" className="font-medium">{said.filter((b, i) => b === BLIND[i].brows).length} of {BLIND.length} right</p>
          <ol className="list-decimal pl-6">{BLIND.map((x, i) => <li key={i}>{BROWS[x.brows]}{said[i] !== x.brows && ` (you said: ${BROWS[said[i]]})`}</li>)}</ol>
          <Button variant="outline" onClick={() => { setSaid([]); setFailed(false); }}>Start again</Button>
        </div>
      )}
      {failed && <Notice role="alert" tone="rose">Couldn't save some of your answers on this computer.</Notice>}
    </Card>
  );
}
