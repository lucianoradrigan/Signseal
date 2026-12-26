/** El avatar deletrea una letra o palabra (ayuda en la práctica con cámara, con los controles plegados, y en Spelling). */
import { useEffect, useMemo } from "react";
import { SignPlayer } from "@/components/SignPlayer";
import { useDatos } from "@/lib/catalog";
import { type AlphaEntry, spellClips, spellTiming } from "@/lib/clips";
import { isStillLetter } from "@/lib/playerPoses";
import { useSettings } from "@/store/settings";

export function LetterAvatar({ text, rate = 1, compact = true, className, seekClip, zoom, onBusy }: { text: string; rate?: number; compact?: boolean; className?: string; seekClip?: { i: number; n: number }; zoom?: boolean; onBusy?: (b: boolean) => void }) {
  const alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const clips = useMemo(() => (alpha ? spellClips(text, alpha, rate) : []), [alpha, text, rate]);
  const empty = !clips.length;
  useEffect(() => { if (empty) onBusy?.(true); return () => { if (empty) onBusy?.(false); }; }, [empty, onBusy]);
  // una letra quieta sola se queda en su sitio: en bucle, el brazo subiría y bajaría sin parar y casi no se vería la letra
  const rest = clips.length > 1 || !isStillLetter(clips[0]);
  if (empty) return <p className="text-sm text-muted">Loading the signer…</p>;
  return <SignPlayer clips={clips} mirrored={mirrored} compact={compact} practice={compact} transFrames={spellTiming(rate).trans} rest={rest} className={className} seekClip={seekClip} handZoom={zoom ?? !compact} handOnly onBusy={onBusy} />;
}
