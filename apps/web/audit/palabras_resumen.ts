/** Junta las partes del banco de palabras y escribe las cifras (D-PN-13), sin puntos ni imágenes. Lo llama `tools/audit/palabras.mjs`: <carpeta de partes> <json de salida>. */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { acierta, aceptaCualquiera, aceptaParecidas, CAUSAS, causa, diferencia, type Fila, media, medidas, parecidas, parecidasCruzadas, puesto, type Regla, type Valor } from "./palabras_medidas";
import { CORTO } from "./palabras";
import { framingHolistic } from "@signseal/vision";
import { APP, CLASES, fuente, lector, manifiesto, NADA, PAQUETE } from "./palabras_motor";

export interface Extra extends Fila { seg: [number, number] | null; sinMano: number; alt?: Float32Array }
const r4 = (x: number) => +x.toFixed(4);
const val = (v: Valor) => ({ v: r4(v.v), ic: v.ic.map(r4), n: v.n, personas: Object.fromEntries(Object.entries(v.personas).map(([k, x]) => [k.replace("asl_signs:", ""), r4(x)])) });

export function leer(dir: string, src: string, cond: string): Extra[] {
  const F = fuente(src).items, out: Extra[] = [];
  for (const f of readdirSync(dir).filter((n) => n.startsWith(`${src}.${cond}.`) && n.endsWith(".json"))) {
    const j = JSON.parse(readFileSync(path.join(dir, f), "utf8")), b = readFileSync(path.join(dir, f.replace(".json", ".f32"))), P = new Float32Array(b.buffer, b.byteOffset, b.length / 4), alt = new Map<number, number[]>(j.alt);
    j.filas.forEach(([i, estado, seg, mano, sinMano, n]: [number, string, [number, number] | null, "left" | "right", number, number]) => {
      out.push({ i, persona: F[i].persona, mitad: F[i].mitad, y: F[i].y, estado, mano, seg, sinMano, probs: estado === "ok" ? P.subarray(n * CLASES, (n + 1) * CLASES) : null, ...(alt.has(n) ? { alt: Float32Array.from(alt.get(n)!) } : {}) });
    });
  }
  return out.sort((a, b) => a.i - b.i);
}

export default async function main([dir, salida]: string[]) {
  const man = manifiesto(), clases = man.modelos.m2_palabras_v4.classes as string[];
  const lex = Object.fromEntries((JSON.parse(readFileSync(path.join(PAQUETE, "datos/lexico.json"), "utf8")).senas as { sign_id: string; glosa: string }[]).map((s) => [s.sign_id, s.glosa]));
  const glosa = (y: number) => lex[clases[y]] ?? clases[y], lim = JSON.parse(readFileSync(path.join(PAQUETE, "datos/limitaciones.json"), "utf8")), difIds = new Set((lim.senas ?? lim).map((x: { sign_id: string }) => x.sign_id));
  const dificil = (f: Fila) => difIds.has(clases[f.y]), S = (c: string) => leer(dir, "asl_signs", c);
  const [m15, m8, m30, ent, m30s, rec] = ["m15", "m8", "m30", "entero", "m30_sin_rejilla", "recortado"].map(S);
  const par = parecidasCruzadas(m15), items = fuente("asl_signs").items, elige = (f: Fila) => f.mitad === "elige";
  const cifras = (f: Extra[]) => { const m = medidas(f, par); return { ...(Object.fromEntries((["acierto", "parecidas", "cualquiera", "top1", "top5"] as const).map((k) => [k, val(m[k])])) as Record<"acierto" | "parecidas" | "cualquiera" | "top1" | "top5", ReturnType<typeof val>>), sin_sena: r4(m.sin_sena), sin_cara: r4(m.sin_cara) }; };
  const solo = (f: Extra[], de: (f: Extra) => boolean) => val(media(f.filter(de).map((x) => ({ persona: x.persona, x: acierta(x) }))));
  const dif = (a: Extra[], b: Extra[], de?: (f: Fila) => number) => val(diferencia(a, b, de));

  // ---------- lo de hoy
  const condiciones = Object.fromEntries(([["m30", m30], ["m15", m15], ["m8", m8], ["entero", ent], ["recortado", rec], ["m30_sin_rejilla", m30s]] as const).map(([k, f]) => [k, cifras(f)]));
  const cortes = Object.fromEntries(([["m30", m30], ["m15", m15], ["m8", m8]] as const).map(([k, f]) => [k, {
    dificiles: solo(f, dificil), las_demas: solo(f, (x) => !dificil(x)), izquierda: solo(f, (x) => x.mano === "left"), derecha: solo(f, (x) => x.mano === "right"),
    elige: solo(f, elige), comprueba: solo(f, (x) => !elige(x)), mano_vista: solo(f, (x) => x.sinMano <= 0.2), mano_perdida: solo(f, (x) => x.sinMano > 0.2) }]));

  // ---------- cuánto se pierde en cada etapa
  const etapas = { todo_bien_a_entero: val(media(ent.map((f) => ({ persona: f.persona, x: acierta(f) - 1 })))), entero_a_recortado: dif(ent, rec), recortado_a_motor_sin_rejilla: dif(rec, m30s), rejilla_a_30: dif(m30s, m30),
    de_30_a_15: dif(m30, m15), de_30_a_8: dif(m30, m8), entero_a_motor_30: dif(ent, m30) };
  const ctl = (c: string, base: Extra[]) => { const f = S(c), a = base.filter((x) => f.some((y) => y.i === x.i)); return { condicion: cifras(f), base: cifras(a), dif: dif(a, f) }; };
  const sensibilidad = { transicion: ctl("m15_transicion", m15), sin_reposo: ctl("m15_sin_reposo", m15), mano_quitada: { ...ctl("m15_mano_quitada", m15), cuadros_sin_mano: (() => { const f = S("m15_mano_quitada"); return r4(f.reduce((s, x) => s + x.sinMano, 0) / f.length); })() },
    espejo: { ...ctl("m15_espejo", m15), misma_respuesta: (() => { const b = new Map(m15.map((x) => [x.i, x])), arg = (p: Float32Array | null) => (p ? p.indexOf(Math.max(...p)) : -1), f = S("m15_espejo"); return r4(f.filter((x) => arg(x.probs) === arg(b.get(x.i)!.probs)).length / f.length); })() } };

  // ---------- lectura posterior: los intentos de 0,5 s o más, y el peso de la mano perdida frente a los intentos que sí la muestran
  const largo = (x: Extra) => items[x.i].T >= CORTO, L = (f: Extra[]) => f.filter(largo);
  const duracion = [[0, 15], [15, 30], [30, 60], [60, 1e4]].map(([a, b]) => { const de = (f: Extra[]) => f.filter((x) => items[x.i].T >= a && items[x.i].T < b); return { cuadros: `${a}-${b === 1e4 ? "…" : b - 1}`, intentos: de(m30).length, ...Object.fromEntries(([["entero", ent], ["m30", m30], ["m15", m15], ["m8", m8]] as const).map(([k, f]) => [k, solo(de(f), () => true)])), sin_sena_a_30: r4(de(m30).filter((x) => !x.seg).length / de(m30).length) }; });
  const desde_medio_segundo = { condiciones: Object.fromEntries(([["m30", m30], ["m15", m15], ["m8", m8], ["entero", ent], ["recortado", rec], ["m30_sin_rejilla", m30s]] as const).map(([k, f]) => [k, cifras(L(f))])),
    etapas: { entero_a_recortado: dif(L(ent), L(rec)), recortado_a_motor_sin_rejilla: dif(L(rec), L(m30s)), rejilla_a_30: dif(L(m30s), L(m30)), de_30_a_15: dif(L(m30), L(m15)), de_30_a_8: dif(L(m30), L(m8)), entero_a_motor_30: dif(L(ent), L(m30)) } };
  // con la mano perdida (> 20 %) se falla más: cuánto subiría el total si fallaran lo mismo que los demás, por persona y luego con todos
  const mano = Object.fromEntries(([["entero", ent], ["m30", m30], ["m15", m15], ["m8", m8]] as const).map(([k, f]) => {
    const seg = f.filter(largo), dentro = [...new Set(seg.map((x) => x.persona))].map((p) => { const g = seg.filter((x) => x.persona === p), v = g.filter((x) => x.sinMano <= 0.2), q = g.filter((x) => x.sinMano > 0.2), m = (a: Extra[]) => a.reduce((s, x) => s + acierta(x), 0) / a.length; return { persona: p, n: g.length, pierde: q.length ? (m(v) - m(q)) * (q.length / g.length) : 0 }; });
    return [k, { con_mano: solo(seg, (x) => x.sinMano <= 0.2), sin_mano: solo(seg, (x) => x.sinMano > 0.2), intentos_sin_mano: r4(seg.filter((x) => x.sinMano > 0.2).length / seg.length), puntos: val(media(dentro.flatMap((d) => Array(d.n).fill({ persona: d.persona, x: d.pierde })))) }];
  }));

  // ---------- errores a propósito
  const errores: Record<string, unknown> = {};
  for (const e of ["manos", "mitad", "inicio"]) { const c = ctl(`error_${e}`, m30); errores[e] = { dif: c.dif, acierto: c.condicion.acierto, notado: c.dif.v <= -0.05 && c.dif.ic[1] < 0 }; }
  const otro = val(media(m30.map((f) => ({ persona: f.persona, x: aceptaCualquiera(f) }))));
  errores.objetivo = { acierto: otro, notado: otro.v <= 0.02 };

  // ---------- causas de los fallos a 8 y de los fallos a 30
  const por = (f: Extra[]) => new Map(f.map((x) => [x.i, x])), M30 = por(m30), E = por(ent);
  const reparto = (f: Extra[]) => {
    const fallos = f.filter((x) => !acierta(x)), c = fallos.map((x) => ({ x, c: causa(x, M30.get(x.i)!, E.get(x.i)!, x.sinMano, par(x)) }));
    return { fallos: fallos.length, de: f.length, peso: Object.fromEntries(CAUSAS.map((k) => [k, val(media(c.map((q) => ({ persona: q.x.persona, x: +(q.c === k) }))))])), puntos: Object.fromEntries(CAUSAS.map((k) => [k, r4(c.filter((q) => q.c === k).length / f.length)])) };
  };
  // qué le pasó al recorte cuando con el intento entero se acertaba: el intento va del cuadro 30 al 30 + T
  const recorte = m30.filter((x) => !acierta(x) && acierta(E.get(x.i)!)).map((x) => { const T = items[x.i].T; return !x.seg ? "sin_sena" : x.seg[0] - 30 > 0.2 * T && x.seg[0] - 30 > 5 ? "empezo_tarde" : 30 + T - x.seg[1] > 0.2 * T && 30 + T - x.seg[1] > 5 ? "corto_antes" : "otro"; });
  const perdidos = m30.filter((x) => !x.seg);
  const causas = { a_8: reparto(m8), a_30: reparto(m30), a_8_desde_medio_segundo: reparto(L(m8)), recorte_a_30: Object.fromEntries(["sin_sena", "empezo_tarde", "corto_antes", "otro"].map((k) => [k, recorte.filter((x) => x === k).length])),
    sin_sena_a_30: { intentos: perdidos.length, sin_mano_mas_de_20: perdidos.filter((x) => x.sinMano > 0.2).length, de_menos_de_12_cuadros: perdidos.filter((x) => items[x.i].T < 12).length } };
  // en qué puesto quedó la seña pedida cuando falló con el intento entero
  const fEnt = ent.filter((x) => !acierta(x)), puestos = Object.fromEntries([["primera_tras_nada", 1, 1], ["2", 2, 2], ["3_a_5", 3, 5], ["6_o_mas", 6, 999]].map(([k, a, b]) => [k, r4(fEnt.filter((x) => { const q = puesto(x.probs!, x.y); return q >= (a as number) && q <= (b as number); }).length / fEnt.length)]));

  // ---------- lo que podría adoptarse: solo la mitad que elige
  const E15 = m15.filter(elige), base = { p: media(E15.map((f) => ({ persona: f.persona, x: aceptaParecidas(f, par) }))).v, c: media(E15.map((f) => ({ persona: f.persona, x: aceptaCualquiera(f) }))).v };
  const familia: { nombre: string; regla: Regla }[] = [];
  const max = (p: Float32Array) => { let m = 0; for (const v of p) if (v > m) m = v; return m; };
  for (const rk of [2, 3, 5]) for (const t of [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4]) familia.push({ nombre: `entre las ${rk} primeras y p ≥ ${t}`, regla: (p, o) => { if (p[o] < t) return false; let n = 1; for (let i = 0; i < CLASES; i++) if (p[i] > p[o]) n++; return n <= rk; } });
  for (const q of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) familia.push({ nombre: `p ≥ ${q} de la primera`, regla: (p, o) => p[o] >= q * max(p) && p[o] > 0.05 });
  const reglas = familia.map(({ nombre, regla }) => {
    const m = (x: (f: Extra) => number) => media(E15.map((f) => ({ persona: f.persona, x: x(f) })), 1).v;
    return { nombre, acierto: r4(m((f) => acierta(f, regla) - acierta(f))), parecidas: r4(m((f) => aceptaParecidas(f, par, regla)) - base.p), cualquiera: r4(m((f) => aceptaCualquiera(f, regla)) - base.c), regla };
  }).sort((a, b) => b.acierto - a.acierto);
  const caben = reglas.filter((r) => r.parecidas <= 0.01 && r.cualquiera <= 0.01), mejor = caben[0];
  const especial = [0, 0.25, 0.5].flatMap((al) => ([["dificiles", dificil], ["todas", () => true]] as const).map(([g, de]) => {
    const mezcla = (f: Extra) => (f.alt && f.probs && de(f) ? { ...f, probs: f.probs.map((v, i) => al * v + (1 - al) * f.alt![i]) } : f), G = E15.filter(de);
    return { alfa: al, grupo: g, intentos: G.length, con_segunda_mano: G.filter((f) => f.alt).length, dif: dif(G, G.map(mezcla)) };
  }));
  const guarda = Object.fromEntries((["m15", "m8"] as const).map((k) => { const f = S(`${k}_guarda`).filter(elige), a = (k === "m15" ? m15 : m8).filter((x) => f.some((y) => y.i === x.i)); return [k, { acierto: dif(a, f), parecidas: dif(a, f, (x) => aceptaParecidas(x, par)) }]; }));
  const potencial = { regla: { mejor: mejor && { ...mejor, regla: undefined, diferencia: val(media(E15.map((f) => ({ persona: f.persona, x: acierta(f, mejor.regla) - acierta(f) })))) }, otras: reglas.slice(0, 12).map(({ regla: _, ...r }) => r) }, lectura_especial: especial, rejilla_que_guarda: guarda };

  // ---------- por seña, a 15
  const propias = parecidas(m15), senas = Array.from({ length: NADA }, (_, y) => { const f = m15.filter((x) => x.y === y); return { sena: glosa(y), n: f.length, acierto: r4(f.reduce((s, x) => s + acierta(x), 0) / f.length), dificil: difIds.has(clases[y]), se_confunde_con: propias[y].map(glosa) }; }).sort((a, b) => a.acierto - b.acierto);

  // ---------- PopSign
  const popsign: Record<string, unknown> = {}, nombres = ["popsign", "pop_d30", "pop_d20", "pop_d13", "pop_corrida", "pop_baja", "pop_d30_15", "pop_d30_8"].filter((n) => readdirSync(dir).some((f) => f.startsWith(`${n}.`)));
  const idDe = Object.fromEntries(nombres.map((n) => [n, fuente(n).items.map((x) => x.id)])), ord = new Map(fuente("popsign").items.map((x, i) => [x.id, i]));
  const P = (n: string, c: string) => leer(dir, n, c).map((f) => ({ ...f, i: ord.get(idDe[n][f.i])! })), ref = nombres.length ? P("popsign", "m30") : [];
  const ver = (f: Extra[]) => ({ videos: f.length, acierto: solo(f, () => true), por_sena: Object.fromEntries([...new Set(f.map((x) => x.y))].map((y) => [glosa(y), solo(f, (x) => x.y === y)])), sin_sena: r4(f.filter((x) => x.estado === "sin_sena").length / f.length), sin_cara: r4(f.filter((x) => x.estado === "sin_cara").length / f.length), cuadros_con_mano: r4(1 - f.reduce((s, x) => s + x.sinMano, 0) / f.length) });
  /** Qué diría la app antes del intento (`framingHolistic`): fracción de videos en que avisa la mitad de los cuadros o más. Que falte la mano no es un aviso. */
  const avisa = (n: string) => { const F = fuente(n), L = lector(n), v = F.items.map((it) => { const x = L.leer(it).map(framingHolistic); return x.filter((q) => q !== "ok" && q !== "hand").length >= x.length / 2; }); L.cerrar(); return r4(v.filter(Boolean).length / v.length); };
  for (const n of nombres) for (const c of n === "popsign" || n === "pop_d30" ? ["entero", "m30", "m15", "m8"] : ["m30"]) {
    const f = P(n, c); if (!f.length) continue;
    const b = n === "popsign" ? ref : n.startsWith("pop_d30") ? P("pop_d30", "m30") : ref;
    popsign[`${n}.${c}`] = { ...ver(f), dif: dif(b, f) };
  }
  for (const n of ["pop_d30", "pop_d20", "pop_d13", "pop_corrida", "pop_baja"].filter((x) => nombres.includes(x))) (popsign[`${n}.m30`] as Record<string, unknown>).dif_con_video_entero = dif(ref, P(n, "m30"));
  for (const n of nombres.filter((x) => popsign[`${x}.m30`])) (popsign[`${n}.m30`] as Record<string, unknown>).la_app_avisa_en = avisa(n);

  const R = { fecha: new Date().toISOString().slice(0, 10), criterios: "D-PN-13", cambios_n03: APP, modelo_sha256: createHash("sha256").update(readFileSync(path.join(PAQUETE, "modelos/m2_palabras_v4.onnx"))).digest("hex"),
    aviso: "En validación, con 4 personas que ya se usaron al ajustar M2: cifras optimistas. Intervalos del 95 % por personas.", intentos: m15.length,
    dorados: existsSync(path.join(dir, "dorados.json")) ? JSON.parse(readFileSync(path.join(dir, "dorados.json"), "utf8")) : null, condiciones, cortes, etapas, sensibilidad, lectura_posterior: { por_duracion: duracion, desde_medio_segundo, mano_perdida: mano }, errores, causas, puestos_con_el_intento_entero: puestos, potencial_solo_mitad_que_elige: potencial, popsign, senas };
  writeFileSync(salida, JSON.stringify(R, null, 1));
  const pc = (v: { v: number; ic: number[] }) => `${(v.v * 100).toFixed(1)} [${v.ic.map((x) => (x * 100).toFixed(1)).join(" a ")}]`, c = condiciones as Record<string, any>;
  for (const k in c) console.log(k.padEnd(16), "acierto", pc(c[k].acierto), "· parecidas", pc(c[k].parecidas), "· cualquiera", pc(c[k].cualquiera), "· top-1", pc(c[k].top1), "· top-5", pc(c[k].top5), "· sin seña", c[k].sin_sena);
  console.log("errores", Object.entries(errores as Record<string, any>).map(([k, e]) => `${k} ${pc(e.dif ?? e.acierto)} ${e.notado ? "notado" : "NO NOTADO"}`).join(" · "));
  console.log("etapas", Object.entries(etapas).map(([k, e]) => `${k} ${pc(e)}`).join(" · "));
}
