import { useSearch } from "@tanstack/react-router";
import { CHECKED_NUMBERS } from "@signseal/vision";
import { NumberSession } from "@/components/NumberSession";

/** Numbers → Practice, con la cámara. `?n=7`: las sesiones empiezan por ese número, si la cámara lo sabe revisar. */
export default function NumbersPractice() {
  const { n } = useSearch({ strict: false }) as { n?: number }, first = String(n);
  return <NumberSession first={(CHECKED_NUMBERS as readonly string[]).includes(first) ? first : undefined} />;
}
