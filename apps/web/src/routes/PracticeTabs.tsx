import { SectionTabs } from "@/components/SectionTabs";
import { useEmbedded } from "@/lib/embed";

/** pestañas de la sección Spelling: mirar (alfabeto, palabras) y practicar con la cámara (letras, con precisión o contra el reloj, y palabras) */
export const SPELLING_TABS = [
  ["/spelling", "Alphabet"], ["/spelling/words", "Words"],
  ["/practice/letters", "Practice letters", "/practice/speed"], ["/practice/spell", "Practice words"],
] as const;

export function PracticeTabs() {
  return useEmbedded() ? null : <SectionTabs name="Spelling" tabs={SPELLING_TABS} split={2} testId="spelling-tabs" />;
}
