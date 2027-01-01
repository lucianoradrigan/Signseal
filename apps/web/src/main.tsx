import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n";
import "./styles/app.css";
import { aslParam } from "./lib/aslParam";
import { router } from "./router";

aslParam("realismo");   // la portada no carga el visor: sin esto, `/?realismo=0` se perdía al entrar en Words

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}><RouterProvider router={router} /></QueryClientProvider>
  </StrictMode>,
);
// sin SW (p. ej. certificado no confiable) la app funciona igual: los artefactos siguen en Cache Storage
if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("service worker:", e?.message ?? e));
