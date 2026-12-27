/** N11 (D-PN-22): 2, 7 y 12 se señan con una mano, aunque el otro brazo cuelgue algo más lejos del reposo del avatar. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { decodeClip, mirrorPose, type RigPose } from "@signseal/asl-core";
import { expect, it } from "vitest";
import { handsInUse, ONE_HANDED } from "./handView";
import { LP_PREFIX } from "./lifeprint";
import { NUMBERS } from "./numbers";

const lib = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../public/avatars/clips.json"), "utf8"));
it("los números de una mano enseñan solo la que seña; los de dos, las dos", () => {
  const idle = decodeClip(lib.clips.idle)[0], up = decodeClip(lib.clips.letter_B)[0] as RigPose, other = mirrorPose(up);
  const both: RigPose[] = Array(20).fill({ ...up, rot: up.rot.map((q, i) => (q.every((x, k) => x === idle.rot[i][k]) ? other.rot[i] : q)) });
  expect(handsInUse(both, idle)).toEqual(["left", "right"]); expect(handsInUse(both, idle, "LP:one thousand")).toEqual(["left", "right"]);
  const names = new Set(NUMBERS.filter((x) => x.value <= 100).map((x) => LP_PREFIX + x.word));
  for (const id of ONE_HANDED) { expect(names, id).toContain(id); expect(handsInUse(both, idle, id), id).toEqual(["right"]); }
});
