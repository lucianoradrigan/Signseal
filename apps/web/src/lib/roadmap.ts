/**
 * Estado del proyecto que muestra el inicio (§4.4 de CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md; criterios en D-PN-15). Es la única fuente:
 * al terminar algo, se cambia aquí. `available`, solo si se puede usar hoy; `in_progress`, si hay trabajo empezado; `planned`, si no.
 * Sin fechas ni porcentajes.
 */
import type { LinkProps } from "@tanstack/react-router";

type To = NonNullable<LinkProps["to"]>;
interface Base {
  id: string; name: string; text: string;
  /** sus señas salen de los videos de referencia: donde no están (la versión pública), se dice */
  videos?: true;
  /** usa los modelos no comerciales: con ellos apagados en el servidor, no se muestra */
  nc?: true;
}
/** `laptop`: en un celular se muestra, sin enlace, y se dice por qué */
export interface Available extends Base { state: "available"; to: To; laptop?: true }
export interface Pending extends Base { state: "in_progress" | "planned" }
export type RoadmapItem = Available | Pending;

export const ROADMAP: readonly RoadmapItem[] = [
  { id: "alphabet", state: "available", to: "/spelling", name: "Alphabet", text: "Watch the signer spell A to Z, slowly or fast." },
  { id: "spelled-words", state: "available", to: "/spelling/words", name: "Spelled words", text: "Type a name or a word and watch it, letter by letter." },
  { id: "letter-practice", state: "available", to: "/practice/letters", name: "Letter practice", text: "Your camera checks the letters you make, hands-free." },
  { id: "spelling-practice", state: "available", to: "/practice/spell", name: "Spelling practice", text: "Spell whole words to your camera, at your own pace." },
  { id: "numbers", state: "available", to: "/numbers", videos: true, name: "Numbers", text: "Learn 0 to 100, count along with the signer, and guess the number." },
  { id: "number-practice", state: "available", to: "/numbers/practice", name: "Number practice", text: "Your camera checks 2 to 9, hands-free." },
  { id: "dictionary", state: "available", to: "/words", name: "Dictionary", text: "Find a word by question, category or search, and see it signed up close." },
  { id: "word-practice", state: "available", to: "/practice/words", nc: true, laptop: true, name: "Word practice", text: "Sign a word and your camera tells you how it went." },
  { id: "look-up", state: "available", to: "/look-up", name: "Look up a phrase", text: "See a phrase signed word by word. It is not ASL grammar." },
  { id: "progress", state: "available", to: "/progress", name: "My progress", text: "Your results and times, saved only on this device." },
  { id: "test-drive", state: "available", to: "/test-drive", name: "Test drive", text: "A guided tour of everything, in about 15 minutes." },
  { id: "labs", state: "available", to: "/labs/turns", nc: true, laptop: true, name: "Labs (beta)", text: "Sign freely and see what SignSeal understood." },

  { id: "word-recognition", state: "in_progress", nc: true, name: "Better word recognition", text: "So the camera understands more of the words you sign." },
  { id: "sign-accuracy", state: "in_progress", name: "More accurate signs", text: "Many words still carry a “Low accuracy” label. We are correcting them in batches." },

  { id: "question-signs", state: "planned", name: "Clearer question words", text: "WHO, WHAT, WHERE and the others again, from new reference videos." },
  { id: "signer-review", state: "planned", name: "Review by fluent signers", text: "A person who is fluent in ASL checks each sign." },
  { id: "sentences", state: "planned", name: "Sentences", text: "ASL grammar, word order and facial expression." },
  { id: "more-number-practice", state: "planned", name: "More numbers with your camera", text: "The 1, and numbers that move, from 10 on." },
];

/** lo que hoy no se puede esperar de SignSeal; va en el aviso de alcance */
export const LIMITS: readonly { id: string; text: string; nc?: true }[] = [
  { id: "not-approved", text: "No sign has been approved yet by a Deaf or fluent ASL signer." },
  { id: "laptop", text: "Practicing words with the camera needs a laptop or desktop computer.", nc: true },
  { id: "j-z", text: "J and Z are shown, but the camera does not check them." },
  { id: "numbers", text: "With numbers, the camera checks only 2 to 9, with your palm facing it." },
];

export const visible = <T extends { nc?: true }>(list: readonly T[], nc: boolean): T[] => list.filter((x) => nc || !x.nc);
