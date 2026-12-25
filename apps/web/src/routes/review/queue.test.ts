import { describe, expect, it } from "vitest";
import type { ClipLib } from "@/lib/playerPoses";
import type { LpEntry } from "@/lib/lifeprint";
import type { Sign } from "@/lib/signs";
import type { ItemState, Served } from "./api";
import { byPriority, FILTERS, keyOf, matches, progress, type Target, targets, visible } from "./queue";
import { playback } from "./seen";

const sign = (sign_id: string, glosa: string) => ({ sign_id, glosa, variantes_de_glosa: [glosa] }) as Sign, lp = (glosa: string) => ({ glosa, file: `${glosa}.f16`, n: 1, fps: 30, aspect: 1 }) as LpEntry;
const t = (id: string, auto: Target["auto"], kind: Target["kind"] = "sign"): Target => ({ kind, id, label: id, auto });
const s = (id: string, state: ItemState, woman = "not_reviewed", man = "not_reviewed") => [`sign ${id}`, { kind: "sign", id, state, avatars: { woman, man } } as unknown as Served] as const;

describe("cola de revisión (T20)", () => {
  it("26 letras; cada palabra con el id de su clip; las que se deletrean no están", () => {
    const x = targets({ all: [sign("ASLLEX:1", "before"), sign("LP:zzcat", "zzcat"), sign("LP:wow", "wow"), sign("ASLLEX:2", "why")], byId: new Map([["ASLLEX:1", lp("past")], ["LP:zzcat", lp("zzcat")]]), spelled: new Set(["LP:wow"]) }, { clips: {} } as unknown as ClipLib);
    expect(x.filter((y) => y.kind === "letter")).toHaveLength(26); expect(x.filter((y) => y.kind === "sign").map((y) => [y.id, y.label]).sort()).toEqual([["ASLLEX:2", "why"], ["LP:past", "before"], ["LP:zzcat", "zzcat"]]);
  });
  it("primero lo medido mal, después lo que pasó las medidas y al final lo revisado", () => expect([t("a", "reviewed"), t("c", "unreviewed"), t("b", "unreviewed"), t("z", "low")].sort(byPriority).map((x) => x.id)).toEqual(["z", "b", "c", "a"]));
  it("una que cambió, o que espera a la persona, no cuenta como revisada", () => {
    const ts = ["a", "b", "c", "d", "e", "f", "g"].map((x) => t(x, "unreviewed")), m = new Map<string, Served>([s("a", "approved", "approved", "approved"), s("b", "needs_correction"), s("c", "not_sure", "not_sure"), s("d", "expired", "expired"), s("e", "waiting_for_reviewer"), s("f", "partly_approved", "approved")]);
    expect(progress(ts, m, "sign")).toEqual({ total: 7, reviewed: 3, approved: 1, waiting: 1 });
    expect(ts.filter((x) => matches("todo", x, m.get(keyOf(x)))).map((x) => x.id)).toEqual(["d", "e", "f", "g"]);
    expect(FILTERS.map((f) => ts.filter((x) => matches(f.id, x, m.get(keyOf(x)))).map((x) => x.id).join(""))).toEqual(["defg", "e", "d", "b", "c", "a", "", "abcdefg", "abcdefg"]);
  });
  it("la que se acaba de juzgar sigue en su sitio, para poder volver a ella", () => {
    const ts = [t("a", "low"), t("b", "low"), t("c", "low")], m = new Map<string, Served>([s("b", "approved")]);
    expect(visible(ts, m, "sign", "todo", "").map((x) => x.id)).toEqual(["a", "c"]); expect(visible(ts, m, "sign", "todo", "", new Set(["sign b"])).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
  it("cómo se reproduce un clip: mismos campos y orden que review_assets.py, sin los ausentes", () => expect(playback({ ...lp("x"), hands: [], steps: { soft: true }, skin: undefined, touch: null } as unknown as LpEntry)).toBe('{"fps":30,"aspect":1,"steps":{"soft":true},"hands":[]}'));
});
