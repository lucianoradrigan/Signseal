import { LetterSession } from "@/components/LetterSession";

/** Letter speed: 5 letras, cada una contra el reloj. El tiempo es speed_drill_time: el final de la primera ventana "correcto" / 30 fps. */
export default function PracticeSpeed() { return <LetterSession mode="speed" />; }
