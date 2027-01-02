// Qué avatares mide el banco (D-I8-92): los activos, `_r4b`, o los que pida SIGNSEAL_AVATARES: `antes` (anteriores a D-I8-69), `i8` (T16), `r2`, `r3`, `r4`.
// Solo los activos escriben en docs/audit. La misma lista, para lo que corre en TypeScript, en apps/web/audit/catalogo.ts.
export const ACTIVOS = "r4b", CUALES = process.env.SIGNSEAL_AVATARES || ACTIVOS, SON_ACTIVOS = CUALES === ACTIVOS;
if (!["antes", "i8", "r2", "r3", "r4", "r4b"].includes(CUALES)) { console.error(`SIGNSEAL_AVATARES=${CUALES}: no existen esos avatares`); process.exit(2); }
export const SUFIJO = CUALES === "antes" ? "" : `_${CUALES}`, CARPETA = `tools/audit/out/${CUALES === "antes" ? "t15" : CUALES}`;
export const GLB = { woman: `models/avatar_asl_mujer${SUFIJO}.glb`, man: `models/avatar_asl_hombre${SUFIJO}.glb` };
