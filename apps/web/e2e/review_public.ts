import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";

/**
 * La carpeta que lee la API de prueba para saber qué se sirve (T20). Todo son enlaces a `public/`, salvo los archivos con las letras, que son copias:
 * la E2E puede cambiar un clip sin tocar los reales. El navegador recibe las mismas copias (ver review.spec.ts).
 */
const REAL = path.resolve(import.meta.dirname, "../public");
export const PUBLIC_COPY = path.join(process.env.SIGNSEAL_E2E_TMP!, "public");
const COPIED = ["avatars/clips.json", "avatars/private/letras/clips.json", "avatars/private/i8/letras"];

export function makePublicCopy() {
  rmSync(PUBLIC_COPY, { recursive: true, force: true });           // borra los enlaces, no lo enlazado
  const build = (rel: string) => {
    mkdirSync(path.join(PUBLIC_COPY, rel), { recursive: true });
    for (const n of readdirSync(path.join(REAL, rel))) {
      const r = path.posix.join(rel, n), to = path.join(PUBLIC_COPY, r);
      if (COPIED.includes(r)) cpSync(path.join(REAL, r), to, { recursive: true, dereference: true });
      else if (COPIED.some((c) => c.startsWith(`${r}/`))) build(r);
      else symlinkSync(path.join(REAL, r), to);
    }
  };
  build("");
}
/** el archivo del que sale una letra en esta máquina: el de I8, el privado o el público */
export function letterFile(l: string): string {
  const json = (f: string) => JSON.parse(readFileSync(path.join(PUBLIC_COPY, f), "utf8")), m = "avatars/private/i8/activos.json", old = "avatars/private/letras/clips.json";
  const f = existsSync(path.join(PUBLIC_COPY, m)) ? json(m).letras?.[l] : undefined;
  if (f) return `avatars/private/i8/${f}`;
  return existsSync(path.join(PUBLIC_COPY, old)) && json(old).clips[`letter_${l}`] ? old : "avatars/clips.json";
}
