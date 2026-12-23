/** H2 (I8): el contacto pulgar–dedo (`touch`) sobrevive al guardar y leer un clip, y los clips anteriores siguen cargando. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avatarHandPoints, type ClipData, type ClipFile, decodeClip, encodeClip, type HandLib, holdClip, idlePose, letterFrame, letterPose, mirrorPose, NB, resamplePoses, type RigPose, solveSequence, wordClip } from "../src";

const pose = (touch?: RigPose["touch"]): RigPose => ({ ...idlePose(), ...(touch ? { touch } : {}) });
const save = (ps: RigPose[], face = false): ClipData => JSON.parse(JSON.stringify(encodeClip(ps, face))) as ClipData;   // como en el archivo
const PUBLIC = join(__dirname, "../../../apps/web/public/avatars");

describe("touch en el formato de clip", () => {
  const seq = [pose(), pose({ right: "index" }), pose({ right: "middle" }), pose({ left: "index" }), pose({ left: "middle", right: "index" }), pose()];
  it("vuelve igual, cuadro por cuadro y mano por mano", () => {
    expect(decodeClip(save(seq)).map((p) => p.touch)).toEqual(seq.map((p) => p.touch));
  });
  it("convive con la cara y con el espejo", () => {
    const ps = seq.map((p) => mirrorPose({ ...p, face: { smile: 0.5 } }));
    const back = decodeClip(save(ps, true));
    expect(back.map((p) => p.touch)).toEqual(ps.map((p) => p.touch));
    expect(back[1].touch?.left).toBe("index");
    expect(back[1].face).toEqual(ps[1].face);
  });
  it("se conserva al remuestrear lo leído", () => {
    const out = resamplePoses(decodeClip(save([pose(), pose({ right: "index" }), pose({ right: "index" })])), 9);
    expect(out[0].touch).toBeUndefined();
    expect(out[8].touch).toEqual({ right: "index" });
  });
  it("sin contacto, el archivo no cambia de forma", () => {
    expect(Object.keys(save([pose(), pose()]))).toEqual(["n", "q"]);
  });
});

describe("touch desde landmarks", () => {
  const lib = JSON.parse(readFileSync(join(__dirname, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
  // mano en F de la biblioteca, en coordenadas de imagen: pulgar e índice a 0,35 palmas, el solver marca el contacto
  const F = avatarHandPoints(letterPose(lib, "F"), "right").map((p) => [p[0], -p[1], -p[2]]);
  const frames = holdClip(letterFrame(F), 6);
  it("una pinza resuelta por el solver llega al archivo y vuelve", () => {
    const ps = solveSequence(frames, 1);
    expect(ps.every((p) => p.touch?.right === "index")).toBe(true);
    expect(decodeClip(save(ps)).every((p) => p.touch?.right === "index")).toBe(true);
  });
  it("wordClip no arrastra ese contacto cuando los dedos vienen de la biblioteca", () => {
    const { poses } = wordClip(frames, lib, { dom: ["S"], nondom: "rest" }, { aspect: 1 });
    expect(save(poses).touch).toBeUndefined();
  });
});

describe("clips anteriores (sin touch)", () => {
  it("un clip antiguo se lee igual que antes", () => {
    const { n, q } = save([pose({ right: "index" })]);
    const [p] = decodeClip({ n, q });
    expect("touch" in p).toBe(false);
    expect(p.rot.flat()).toEqual(q);
  });
  it("un valor desconocido o una lista corta no rompen la lectura", () => {
    const c = { ...save([pose(), pose()]), touch: { right: "?" } } as ClipData;
    expect(decodeClip(c).map((p) => p.touch)).toEqual([undefined, undefined]);
  });
  // el privado solo existe en esta máquina
  for (const f of ["clips.json", "private/letras/clips.json"]) it.skipIf(!existsSync(join(PUBLIC, f)))(`carga ${f}`, () => {
    const file = JSON.parse(readFileSync(join(PUBLIC, f), "utf8")) as ClipFile;
    for (const c of Object.values(file.clips)) {
      const ps = decodeClip(c);
      expect(ps).toHaveLength(c.n);
      expect(ps[c.n - 1].rot.flat()).toEqual(c.q.slice((c.n - 1) * NB * 4));
    }
  });
});
