/** Los avatares que pide la URL (`aslModels.ts` dice cuáles hay), recordados en la pestaña. Aparte y sin dependencias: `main.tsx` lo lee al abrir, también en las páginas sin avatar */
const KEYS = ["avatar", "model", "manobase", "activos", "realismo"] as const, KEY = (k: string) => `signseal.asl.${k}`;

export function aslParam(k: (typeof KEYS)[number], search = location.search): string | null {
  const u = new URLSearchParams(search);
  try {
    const av = u.get("avatar"), keep = (key: string, v: string | null) => (v === null ? sessionStorage.removeItem(KEY(key)) : sessionStorage.setItem(KEY(key), v));
    if (av !== null) for (const key of KEYS) keep(key, key === "avatar" ? av : av === "asl" ? u.get(key) : null);
    else {
      if (u.has("activos")) keep("activos", u.get("activos") === "antes" ? "antes" : null);
      if (u.has("realismo")) keep("realismo", ["0", "2", "4", "4b"].includes(u.get("realismo")!) ? u.get("realismo") : null);
    }
    return sessionStorage.getItem(KEY(k));
  } catch { return u.get(k); }
}
