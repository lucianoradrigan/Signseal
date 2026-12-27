/**
 * Numbers → Practice: los números que la cámara sabe revisar, con la misma sesión manos libres de Practice letters (`LetterSession`). Aquí va solo lo propio: quién lee la
 * mano, el 5 (que es también la mano abierta), quién lo enseña y por qué hay que girar la palma. Criterios y medidas en D-PN-20.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CHECKED_NUMBERS, NUMBERS9, readNumber } from "@signseal/vision";
import { LetterSession, type Subject } from "@/components/LetterSession";
import { NumberTabs } from "@/components/Numbers";
import { SignPlayer } from "@/components/SignPlayer";
import { Card } from "@/components/ui/card";
import { sessionItems } from "@/lib/letters";
import { useLifeprint } from "@/lib/lifeprint";
import { NUMBERS, numberSigns, useNumberClips } from "@/lib/numbers";
import { useNumbersHere } from "@/lib/numbersHere";
import { useSettings } from "@/store/settings";

const OPEN = "5";
/** Al contar, del 1 al 5 la palma mira hacia quien seña. La red solo se midió con la palma hacia la cámara, así que esos se piden girados */
const facesYou = (item: string) => Number(item) < 6;
/** segundos que se sostiene el número: aquí hay que copiarlo, y no solo reconocerlo */
const HOLD = 3;
/** El 5 no abre la sesión: la mano abierta que la empezó tendría que soltarse antes de contar. Si la persona lo elige, va el primero */
export function pickNumbers(n: number, first?: string): string[] {
  const xs = sessionItems(CHECKED_NUMBERS, n, first);
  return first || xs[0] !== OPEN ? xs : [...xs.slice(1), OPEN];
}
const HINT = new Map(NUMBERS.map((x) => [String(x.value), x.hint]));

function Signer({ item, n, onBusy }: { item: string; n: number; onBusy: (b: boolean) => void }) {
  const lp = useLifeprint(), mirrored = useSettings((s) => s.dominantHand) === "left";
  const signs = useMemo(() => { const all = lp.data && numberSigns(lp.data); return all ? CHECKED_NUMBERS.flatMap((v) => all.get(Number(v)) ?? []) : []; }, [lp.data]);
  const clips = useNumberClips(signs), i = signs.findIndex((x) => String(x.value) === item), clip = clips.data?.[i];
  const one = useMemo(() => (clip ? [clip] : []), [clip]), waiting = lp.isLoading || (signs.length > 0 && clips.isLoading);
  useEffect(() => { if (waiting) onBusy(true); return () => { if (waiting) onBusy(false); }; }, [waiting, onBusy]);
  if (waiting) return <p className="text-sm text-muted">Loading the signer…</p>;
  if (!clip) return <Card className="space-y-2" data-testid="number-no-signer"><p className="text-heading">How to sign {item}</p><p>{HINT.get(item)}</p><p className="text-muted">The signer can&apos;t show this number in this version.</p></Card>;
  return <SignPlayer clips={one} mirrored={mirrored} compact practice handZoom handOnly hold={HOLD} palmTurn={facesYou(item) ? Math.PI : 0} seekClip={{ i: 0, n }} onBusy={onBusy} />;
}

/** en la versión pública no hay señas de números: Learn no las enseña */
const WatchAll = () => (useNumbersHere() ? <> You can watch them all in <Link to="/numbers" className="text-ink underline underline-offset-2">Learn</Link>.</> : null);
const Shows = () => { const { t } = useTranslation(); return t(useNumbersHere() ? "practice.numbers.session.signer" : "practice.numbers.session.noSigner"); };

const SUBJECT: Subject = {
  read: readNumber, items: { index: (x) => NUMBERS9.indexOf(x as (typeof NUMBERS9)[number]), open: OPEN }, name: (i) => NUMBERS9[i], pick: pickNumbers, texts: "numbers",
  tabs: <NumberTabs />, signer: (p) => <Signer {...p} />,
  link: ({ item, className, children }) => <Link to="/numbers" search={{ n: Number(item) }} className={className}>{children}</Link>,
  tip: (item, t) => ({ watch: t(facesYou(item) ? "practice.numbers.turn" : `practice.numbers.touch.${item}`), live: null, missed: () => null }),
  shows: <Shows />,
  scope: (
    <div className="space-y-1 text-sm text-muted" data-testid="numbers-scope">
      <p>The camera checks 2 to 9. It still misses the 1 on some hands, so it doesn&apos;t ask for it. From 10 on, most numbers move, and it can&apos;t check them yet.<WatchAll /></p>
      <p>It learned from photos of 8 people in ASL-HG (Pranto et al., 2025, CC BY 4.0). No Deaf or fluent signer has reviewed it.</p>
    </div>
  ),
};
/** `first`: el número que eligió la persona */
export const NumberSession = ({ first }: { first?: string }) => <LetterSession key={first ?? ""} mode="numbers" first={first} subject={SUBJECT} />;
