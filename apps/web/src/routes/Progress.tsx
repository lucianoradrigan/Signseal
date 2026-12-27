import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { LETTERS24 } from "@signseal/asl-core";
import { LetterTimes } from "@/components/LetterTimes";
import { Seal } from "@/components/Seal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { clearProgress, listProgress, mastered, type ProgressItem } from "@/lib/progress";
import { clearTimings, useTimings } from "@/lib/timings";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

const ago = (iso: string) => { const d = (Date.now() - Date.parse(iso)) / 86400000; return d < 1 ? "today" : d < 2 ? "yesterday" : `${Math.floor(d)} days ago`; };
const ok = (p: ProgressItem) => (p.results.correcto ?? 0) + (p.results.aceptada ?? 0);

/** My progress (I2.5): solo este dispositivo. */
export default function Progress() {
  const [items, setItems] = useState<ProgressItem[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const f = () => { listProgress().then(setItems).catch(() => setItems([])); };
    f(); window.addEventListener("signseal-progress", f);
    return () => window.removeEventListener("signseal-progress", f);
  }, []);
  const times = useTimings() ?? [], hasBest = useSettings((s) => Object.keys(s.speedBest).length > 0);
  const deleteAll = async () => {
    useSettings.setState({ speedBest: {} });                                 // las mejores marcas de Letter speed también son progreso
    await Promise.allSettled([clearProgress(), clearTimings()]); setConfirm(false);
  };
  const letters = new Map((items ?? []).filter((x) => x.kind === "letter").map((x) => [x.id, x]));
  const signs = (items ?? []).filter((x) => x.kind === "sign").sort((a, b) => b.last.localeCompare(a.last));
  const numbers = (items ?? []).filter((x) => x.kind === "number").sort((a, b) => Number(a.id) - Number(b.id)), sum = (f: (p: ProgressItem) => number) => numbers.reduce((n, p) => n + f(p), 0);
  return (
    <div className="space-y-6">
      <div className="space-y-1"><h1 className="text-title">My progress</h1>
        <p className="text-muted">Saved only on this device. Nothing is uploaded.</p></div>
      <Card className="space-y-3">
        <h2 className="text-heading">Letters</h2>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8" data-testid="progress-letters">
          {LETTERS24.map((L) => {
            const p = letters.get(L);
            return (
              <li key={L}>
                <Link to="/practice/letters" search={{ letter: L }} className={cn("flex min-h-16 flex-col items-center justify-center rounded-xl ring-1 ring-line",
                  !p ? "bg-white" : mastered(p) ? "bg-success-bg" : "bg-hl-100")}
                  aria-label={p ? `${L} ${ok(p)}/${p.attempts} right, last ${ago(p.last)}` : `${L}: not practiced yet`}>
                  <span className="text-2xl font-semibold">{L}</span>{" "}
                  <span className="text-sm tabular-nums text-muted">{p ? `${ok(p)}/${p.attempts}` : "—"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">Green: right at least twice and in at least half of the attempts. Amber: keep practicing. J and Z are not checked yet.</p>
      </Card>
      <LetterTimes history={times} />
      <Card className="space-y-3" data-testid="progress-numbers">
        <h2 className="text-heading">Numbers</h2>
        {numbers.length === 0 ? <p className="text-muted">No guesses yet. Play <Link to="/numbers/guess" className="underline">Guess the number</Link>.</p> : <>
          <p className="text-lg tabular-nums" data-testid="numbers-total">{sum(ok)} of {sum((p) => p.attempts)} guesses right</p>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {numbers.map((p) => (
              <li key={p.key}><Link to="/numbers" search={{ n: Number(p.id) }} className={cn("flex min-h-16 flex-col items-center justify-center rounded-xl ring-1 ring-line", mastered(p) ? "bg-success-bg" : "bg-hl-100")}
                aria-label={`${p.label} ${ok(p)}/${p.attempts} right, last ${ago(p.last)}`}>
                <span className={cn("font-semibold", p.label.length > 5 ? "text-base" : "text-2xl")}>{p.label}</span>{" "}<span className="text-sm tabular-nums text-muted">{ok(p)}/{p.attempts}</span></Link></li>
            ))}
          </ul>
          <p className="text-sm text-muted">From Guess, in Numbers. Green: right at least twice and in at least half of the guesses. Amber: watch it again.</p>
        </>}
      </Card>
      <Card className="space-y-3">
        <h2 className="text-heading">Signs</h2>
        {signs.length === 0 ? <div className="flex items-center gap-4"><Seal pose="wait" className="h-16 w-16" /><p className="text-muted">No word practice yet. <Link to="/look-up" className="underline">Look up a sign</Link> and press "Practice this sign".</p></div> : (
          <table className="w-full text-left text-sm tabular-nums">
            <thead><tr><th className="py-1">Sign</th><th>Attempts</th><th>Right</th><th>Close</th><th>Last</th></tr></thead>
            <tbody>{signs.map((p) => (
              <tr key={p.key} className="border-t border-line">
                <th className="py-2 font-medium"><Link to="/practice/words" search={{ sign: p.id }} className="underline underline-offset-2">{p.label}</Link></th>
                <td>{p.attempts}</td><td>{ok(p)}</td><td>{p.results.casi ?? 0}</td><td>{ago(p.last)}</td>
              </tr>))}</tbody>
          </table>
        )}
      </Card>
      {!confirm ? <Button variant="ghost" disabled={!items?.length && !times.length && !hasBest} onClick={() => setConfirm(true)}><Trash2 aria-hidden className="h-4 w-4" /> Delete all progress</Button>
        : <div className="flex gap-2"><Button variant="danger" onClick={deleteAll} data-testid="progress-delete">Yes, delete all progress and times</Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button></div>}
    </div>
  );
}
