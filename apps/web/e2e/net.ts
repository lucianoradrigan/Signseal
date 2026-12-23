import type { BrowserContext, Page } from "@playwright/test";

/**
 * Vigila todo lo que sale del navegador (H11). Anota como fuga:
 * - cualquier petición a otro origen, también desde un worker, y lo que la política de contenido haya bloqueado;
 * - cualquier envío: método distinto de GET o HEAD, un cuerpo, `sendBeacon`, o datos en la URL de la API;
 * - cualquier WebSocket, EventSource, WebRTC o WebTransport.
 * La única conexión admitida es la recarga en caliente de Vite, y solo contra el servidor de desarrollo.
 */
export interface Fuga { tipo: "origen" | "envio" | "canal" | "bloqueado"; detalle: string }

export async function vigilar(context: BrowserContext, page: Page, base: string): Promise<{ fugas: Fuga[]; vistas: string[] }> {
  const origen = new URL(base).origin, fugas: Fuga[] = [], vistas: string[] = [];
  const anota = (tipo: Fuga["tipo"], detalle: string) => { fugas.push({ tipo, detalle: detalle.slice(0, 200) }); };
  const dev = /javascript/.test((await page.request.get("/@vite/client")).headers()["content-type"] ?? "");
  const hmr = (u: string) => dev && u.startsWith(`${origen.replace(/^http/, "ws")}/?token=`);
  context.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol === "blob:" || u.protocol === "data:") return;                 // no salen del navegador
    vistas.push(`${r.method()} ${u.pathname}`);
    if (u.origin !== origen) anota("origen", `${r.resourceType()} ${r.url()}`);
    if (!["GET", "HEAD"].includes(r.method()) || r.postDataBuffer() || r.resourceType() === "ping") anota("envio", `${r.method()} ${r.resourceType()} ${r.url()}`);
    if (u.origin === origen && u.pathname.startsWith("/api/") && u.search) anota("envio", `datos en la URL: ${r.url()}`);
  });
  page.on("websocket", (w) => { if (!hmr(w.url())) anota("canal", `WebSocket ${w.url()}`); });
  // lo que el navegador bloquea no llega a la red, pero alguien lo intentó
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) anota("bloqueado", m.text()); });
  await page.exposeFunction("__fuga", (tipo: Fuga["tipo"], detalle: string) => { if (!(tipo === "canal" && hmr(detalle.split(" ")[1] ?? ""))) anota(tipo, detalle); });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { __fuga: (t: string, d: string) => void };
    document.addEventListener("securitypolicyviolation", (e) => w.__fuga("bloqueado", `${e.effectiveDirective} ${e.blockedURI}`));
    const beacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (u, d) => { w.__fuga("envio", `sendBeacon ${u}`); return beacon(u, d); };
    for (const k of ["WebSocket", "EventSource", "RTCPeerConnection", "WebTransport"]) {
      const C = w[k] as (new (...a: unknown[]) => object) | undefined;
      if (C) w[k] = new Proxy(C, { construct(t, a) { w.__fuga("canal", `${k} ${String(a[0] ?? "")}`); return new t(...a); } });
    }
  });
  return { fugas, vistas };
}
