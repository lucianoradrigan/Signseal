import { createRootRoute, createRoute, createRouter, lazyRouteComponent } from "@tanstack/react-router";
import { Layout } from "./components/Layout";

const root = createRootRoute({ component: Layout, notFoundComponent: lazyRouteComponent(() => import("./routes/NotFound")) });
const str = (v: unknown) => (typeof v === "string" && v.length < 64 ? v : undefined);
const parent = { getParentRoute: () => root };

const home = createRoute({ ...parent, path: "/", component: lazyRouteComponent(() => import("./routes/Home")) });
const learn = createRoute({ ...parent, path: "/learn/letters", component: lazyRouteComponent(() => import("./routes/LearnLetters")) });
const learnOne = createRoute({ ...parent, path: "/learn/letters/$letter", component: lazyRouteComponent(() => import("./routes/LearnLetter")) });
const pLetters = createRoute({ ...parent, path: "/practice/letters", component: lazyRouteComponent(() => import("./routes/PracticeLetters")),
  validateSearch: (s: Record<string, unknown>): { letter?: string } => ({ letter: str(s.letter) }) });
const pSpeed = createRoute({ ...parent, path: "/practice/speed", component: lazyRouteComponent(() => import("./routes/PracticeSpeed")) });
const pSpell = createRoute({ ...parent, path: "/practice/spell", component: lazyRouteComponent(() => import("./routes/PracticeSpell")) });
const pWords = createRoute({ ...parent, path: "/practice/words", component: lazyRouteComponent(() => import("./routes/PracticeWords")),
  validateSearch: (s: Record<string, unknown>): { sign?: string } => ({ sign: str(s.sign) }) });
const dict = createRoute({ ...parent, path: "/dictionary", component: lazyRouteComponent(() => import("./routes/Dictionary")) });
const dictOne = createRoute({ ...parent, path: "/dictionary/$signId", component: lazyRouteComponent(() => import("./routes/DictionaryEntry")) });
const settings = createRoute({ ...parent, path: "/settings", component: lazyRouteComponent(() => import("./routes/Settings")) });
const labs = createRoute({ ...parent, path: "/labs/turns", component: lazyRouteComponent(() => import("./routes/LabsTurns")) });
const capture = createRoute({ ...parent, path: "/capture", component: lazyRouteComponent(() => import("./routes/capture/Capture")),
  validateSearch: (s: Record<string, unknown>): { plan?: string } => ({ plan: str(s.plan) }) });

const status = createRoute({ ...parent, path: "/status", component: lazyRouteComponent(() => import("./routes/Status")) });
const phone = createRoute({ ...parent, path: "/phone", component: lazyRouteComponent(() => import("./routes/Phone")) });
const welcome = createRoute({ ...parent, path: "/welcome", component: lazyRouteComponent(() => import("./routes/Welcome")) });
const spelling = createRoute({ ...parent, path: "/spelling", component: lazyRouteComponent(() => import("./routes/SpellingAlphabet")) });
const spellingWords = createRoute({ ...parent, path: "/spelling/words", component: lazyRouteComponent(() => import("./routes/SpellingWords")) });
const numbers = createRoute({ ...parent, path: "/numbers", component: lazyRouteComponent(() => import("./routes/Numbers")),
  // `n`, un número (llega como número o como texto); lo que no lo es se queda en -1, y la página lo dice
  validateSearch: (s: Record<string, unknown>): { n?: number } => ({ n: s.n === undefined || s.n === "" ? undefined : Number.isFinite(Number(s.n)) ? Number(s.n) : -1 }) });
const numbersCount = createRoute({ ...parent, path: "/numbers/count", component: lazyRouteComponent(() => import("./routes/NumbersCount")) });
const numbersGuess = createRoute({ ...parent, path: "/numbers/guess", component: lazyRouteComponent(() => import("./routes/NumbersGuess")) });
const numbersPractice = createRoute({ ...parent, path: "/numbers/practice", component: lazyRouteComponent(() => import("./routes/NumbersPractice")),
  validateSearch: (s: Record<string, unknown>): { n?: number } => ({ n: Number(s.n) || undefined }) });
const words = createRoute({ ...parent, path: "/words", component: lazyRouteComponent(() => import("./routes/Words")),
  // `w`, una palabra; `c`, una categoría; `q`, lo escrito en la búsqueda, para que Atrás lo devuelva (un número llega como número)
  validateSearch: (s: Record<string, unknown>): { w?: string; c?: string; q?: string } => ({ w: typeof s.w === "string" ? s.w : undefined, c: str(s.c), q: s.q === undefined ? undefined : String(s.q).slice(0, 100) || undefined }) });
const sentences = createRoute({ ...parent, path: "/sentences", component: lazyRouteComponent(() => import("./routes/Sentences")) });
const lookUp = createRoute({ ...parent, path: "/look-up", component: lazyRouteComponent(() => import("./routes/LookUp")),
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({ q: typeof s.q === "string" && s.q.length <= 200 ? s.q : undefined }) });
const progress = createRoute({ ...parent, path: "/progress", component: lazyRouteComponent(() => import("./routes/Progress")) });
const testDrive = createRoute({ ...parent, path: "/test-drive", component: lazyRouteComponent(() => import("./routes/TestDrive")) });
const replay = createRoute({ ...parent, path: "/replay", component: lazyRouteComponent(() => import("./routes/Replay")) });

// I8 (T20): modo supervisión. No sale en el menú; sin la clave de la API no enseña nada
const review = createRoute({ ...parent, path: "/review", component: lazyRouteComponent(() => import("./routes/review/Review")),
  validateSearch: (s: Record<string, unknown>): { k?: "letter" | "sign"; id?: string } => ({ k: s.k === "letter" || s.k === "sign" ? s.k : undefined, id: typeof s.id === "string" && s.id.length <= 200 ? s.id : undefined }) });

// I6: banco de pruebas del avatar ASL, solo en desarrollo (no existe en el build de producción)
const devAvatar = import.meta.env.DEV ? [createRoute({ ...parent, path: "/dev/avatar", component: lazyRouteComponent(() => import("./routes/DevAvatar")) }),
  // M04: los estados de la cámara, todos a la vez y sobre un fondo dibujado
  createRoute({ ...parent, path: "/dev/stage", component: lazyRouteComponent(() => import("./routes/DevStage")) }),
  // piloto de Sentences: texto a ASL con seis oraciones, en borrador
  // avatares de realismo (D-I8-72): antes y después, al azar y sin decir cuál es
  // rutina R3: un brazo, cuadro a cuadro, junto al video
  createRoute({ ...parent, path: "/dev/brazo", component: lazyRouteComponent(() => import("./routes/DevArm")), validateSearch: (s: Record<string, unknown>): { w?: string } => ({ w: typeof s.w === "string" ? s.w.slice(0, 80) : undefined }) }),
  createRoute({ ...parent, path: "/dev/avatares", component: lazyRouteComponent(() => import("./routes/DevAvatars")) }),
  createRoute({ ...parent, path: "/dev/sentences", component: lazyRouteComponent(() => import("./routes/DevSentences")) })] : [];

const routeTree = root.addChildren([home, spelling, spellingWords, numbers, numbersCount, numbersGuess, numbersPractice, words, sentences, learn, learnOne, pLetters, pSpeed, pSpell, pWords, dict, dictOne, settings, labs, capture,
  status, phone, welcome, lookUp, progress, testDrive, replay, review, ...devAvatar]);
export const router = createRouter({ routeTree, defaultPreload: "intent", scrollRestoration: true });
declare module "@tanstack/react-router" { interface Register { router: typeof router } }
