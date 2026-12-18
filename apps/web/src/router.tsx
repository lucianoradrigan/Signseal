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

const routeTree = root.addChildren([home, learn, learnOne, pLetters, pSpeed, pSpell, pWords, dict, dictOne, settings, labs, capture]);
export const router = createRouter({ routeTree, defaultPreload: "intent", scrollRestoration: true });
declare module "@tanstack/react-router" { interface Register { router: typeof router } }
