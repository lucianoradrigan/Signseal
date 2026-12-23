/**
 * I4: genera apps/web/public/avatars/clips.json (idle, 26 letras, 10 palabras) desde la biblioteca de manos y los clips
 * de origen elegidos (tools/avatars/select_word_clips.py). Solo con SIGNSEAL_CLIPS_GEN=1. Escribe además en
 * tools/avatars/out/i4rt/ la reconstrucción de landmarks de cada palabra (para M2, tools/avatars/eval_i4.py) y el informe.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avatarHandPoints, letterPose, encodeClip, FR, type ClipFile, type HandLib, idlePose, letterClip, reconstructFrame, TEMPLATE_ASPECT, wordClip, type WordSpec } from "../src";

const ROOT = join(__dirname, "..", "..", "..");
/** SIGNSEAL_CLIPS_OUT=<directorio>: genera todo ahí, sin tocar clips.json ni i4rt */
const APARTE = process.env.SIGNSEAL_CLIPS_OUT;
const OUT = APARTE ? join(APARTE, "clips.json") : join(ROOT, "apps/web/public/avatars/clips.json");
const RT = APARTE ? join(APARTE, "i4rt") : join(ROOT, "tools/avatars/out/i4rt");
describe.skipIf(!process.env.SIGNSEAL_CLIPS_GEN)("I4: clips.json", () => {
  it("idle + letras + palabras", () => {
    const lib = JSON.parse(readFileSync(join(ROOT, "tools/avatars/handshapes.json"), "utf8")) as HandLib;
    const clips: ClipFile["clips"] = {};
    clips.idle = encodeClip([idlePose()]);
    for (const L of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") { const c = letterClip(lib, L); clips[`letter_${L}`] = encodeClip(L === "J" || L === "Z" ? c : [c[0]]); }
    const origen = join(ROOT, "tools/avatars/out/words/clips_origen.json");
    const report: unknown[] = [];
    if (existsSync(origen)) {
      mkdirSync(join(RT, "words"), { recursive: true });
      const spec = JSON.parse(readFileSync(join(ROOT, "tools/avatars/manos_por_palabra.json"), "utf8")) as Record<string, WordSpec>;
      for (const w of JSON.parse(readFileSync(origen, "utf8")) as { sign_id: string; archivo?: string }[]) {
        if (!w.archivo || !spec[w.sign_id]) continue;
        const buf = readFileSync(join(ROOT, w.archivo));
        const fr = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
        const { poses, aligned, report: r } = wordClip(fr, lib, spec[w.sign_id], { stages: process.env.SIGNSEAL_STAGES });
        clips[`sign_${w.sign_id}`] = encodeClip(poses, true);
        const rec = new Float32Array(fr.length);
        aligned.forEach((p, t) => rec.set(reconstructFrame(p, fr.subarray(t * FR, (t + 1) * FR), TEMPLATE_ASPECT), t * FR));
        const f = `${w.sign_id.replace(":", "_")}.f32`;
        writeFileSync(join(RT, "words", f), Buffer.from(rec.buffer));
        report.push({ sign_id: w.sign_id, file: f, ...r });
      }
      writeFileSync(join(RT, "words.json"), JSON.stringify(report, null, 1));
    }
    mkdirSync(RT, { recursive: true });
    writeFileSync(join(RT, "letters.json"), JSON.stringify("ABCDEFGHIKLMNOPQRSTUVWXY".split("").map((L) => ({ letra: L, avatar: avatarHandPoints(letterPose(lib, L), "right").map((p) => [p[0], -p[1], -p[2]]) }))));
    const file: ClipFile = { version: 1, fps: 30, nb: idlePose().rot.length, clips };
    writeFileSync(OUT, JSON.stringify(file));
    console.log("CLIPS", Object.keys(clips).length, JSON.stringify(report.map((r) => { const x = r as { sign_id: string; dominant: string; segments: { shape: string }[]; penetrations: number; frames: number }; return [x.sign_id, x.dominant, x.segments.map((s) => s.shape).join(">"), x.penetrations, x.frames]; })));
    expect(Object.keys(clips).length).toBeGreaterThanOrEqual(27);
  }, 300_000);
});
