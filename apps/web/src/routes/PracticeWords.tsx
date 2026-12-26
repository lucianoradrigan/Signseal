import { useSearch } from "@tanstack/react-router";
import { WordGate } from "@/components/WordGate";
import { WordSession } from "@/components/WordSession";

/** Práctica de señas completas (NC): descarga diferida (D2), solo portátil (D3), compuerta de cara (D1), orden de E6. */
export default function PracticeWords() {
  const { sign } = useSearch({ strict: false }) as { sign?: string };
  return <WordGate>{(cat, signs) => <WordSession key={sign} cat={cat} signs={signs} first={sign} />}</WordGate>;
}
