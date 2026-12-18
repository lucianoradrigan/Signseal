/** I4: genera apps/web/public/avatars/clips.json (idle + 26 letras) desde la biblioteca de manos. Solo con SIGNSEAL_CLIPS_GEN=1. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { encodeClip, type ClipFile, type HandLib, idlePose, letterClip } from "../src";

const ROOT = join(__dirname, "..", "..", "..");
const OUT = join(ROOT, "apps/web/public/avatars/clips.json");
describe.skipIf(!process.env.SIGNSEAL_CLIPS_GEN)("I4: clips.json", () => {
  it("idle + letras", () => {
    const lib = JSON.parse(readFileSync(join(ROOT, "tools/avatars/handshapes.json"), "utf8")) as HandLib;
    const prev: ClipFile | null = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
    const clips: ClipFile["clips"] = {};
    for (const [k, v] of Object.entries(prev?.clips ?? {})) if (k.startsWith("sign_")) clips[k] = v;   // conserva las palabras
    clips.idle = encodeClip([idlePose()]);
    for (const L of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") clips[`letter_${L}`] = encodeClip(letterClip(lib, L));
    const file: ClipFile = { version: 1, fps: 30, nb: idlePose().rot.length, clips };
    writeFileSync(OUT, JSON.stringify(file));
    expect(Object.keys(clips).length).toBeGreaterThanOrEqual(27);
  });
});
