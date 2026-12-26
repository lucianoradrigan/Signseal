import { useSearch } from "@tanstack/react-router";
import { LetterSession } from "@/components/LetterSession";
import { letterIndex } from "@/lib/letters";

/** Practice letters: con `?letter=F`, las sesiones empiezan por esa letra. */
export default function PracticeLetters() {
  const { letter } = useSearch({ strict: false }) as { letter?: string };
  const first = letter && letterIndex(letter) >= 0 ? letter.toUpperCase() : undefined;
  return <LetterSession key={first ?? ""} mode="letters" first={first} />;
}
