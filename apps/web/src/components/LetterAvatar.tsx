/** El avatar deletrea una letra o palabra (ayuda en la práctica con cámara y en Spelling). */
import { useMemo } from "react";
import { SignPlayer } from "@/components/SignPlayer";
import { useDatos } from "@/lib/catalog";
import { type AlphaEntry, spellClips, spellTiming } from "@/lib/clips";
import { useSettings } from "@/store/settings";

export function LetterAvatar({ text, rate = 1, compact = true, className, seekClip, zoom }: { text: string; rate?: number; compact?: boolean; className?: string; seekClip?: { i: number; n: number }; zoom?: boolean }) {
  const alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const { hold, trans } = spellTiming(rate);
  const clips = useMemo(() => (alpha ? spellClips(text, alpha, hold) : []), [alpha, text, hold]);
  if (!clips.length) return <p className="text-sm text-muted">Loading the signer…</p>;
  return <SignPlayer clips={clips} mirrored={mirrored} compact={compact} transFrames={trans} className={className} seekClip={seekClip} handZoom={zoom ?? !compact} handOnly />;
}
