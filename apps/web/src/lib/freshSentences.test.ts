import { describe, expect, it } from "vitest";
import { buscador } from "../../audit/gramatica";
import { englishToAsl } from "./englishToAsl";

/** Fallos que aparecieron con oraciones escritas por alguien que no vio el código (bloque 5 de docs/CICLO_RECURSOS.md). */
const find = buscador(), word = (t: string, w: string) => englishToAsl(t, find).words.find((x) => x.text.toLowerCase() === w)!, gloss = (t: string) => englishToAsl(t, find).gloss.map((g) => g.label).join(" ");
describe("oraciones nuevas", () => {
  it("“is over” quiere decir que terminó, no un lugar", () => { for (const t of ["When class is over, I will walk to the library.", "The movie is over.", "The war was over in May."]) expect(word(t, "over").states, t).toEqual(["missing"]); expect(word("The lamp is over the table.", "over").states).toEqual(["simplified"]); });
  it("“right now” es NOW: “right” no se deletrea", () => { expect(word("I am busy right now.", "right").states[0]).toBe("inside"); expect(gloss("I am busy right now.")).toBe("NOW I / ME BUSY"); expect(gloss("My answer is right.")).toContain("RIGHT"); });
  it("“have … since” sigue pasando: SINCE lo dice y no hay FINISH", () => {
    expect(gloss("I have been tired since Monday.")).toBe("I / ME TIRED SINCE MONDAY"); expect(gloss("My father has worked there since May.")).not.toContain("FINISH"); expect(gloss("We have not seen them since March.")).not.toContain("FINISH");
    expect(gloss("I have eaten lunch.")).toContain("FINISH"); expect(word("I've had a cold since Monday.", "'ve").states).toEqual(["inside"]);
  });
  it("“meeting” es reunión o encontrarse, según la oración", () => { for (const t of ["How was the meeting?", "She can't come to the meeting.", "Meetings are long."]) expect(gloss(t), t).toContain("MEETING"); for (const t of ["I am meeting my friend at three.", "Nice meeting you."]) { expect(gloss(t), t).toContain("MEET"); expect(gloss(t), t).not.toContain("MEETING"); } });
  it("el semáforo no es una lámpara", () => { for (const t of ["Turn left at the light and walk two blocks.", "The traffic light is red.", "Stop at the light."]) expect(word(t, "light").states, t).toEqual(["missing"]); expect(word("Turn off the light.", "light").states).toEqual(["signed"]); });
  it("rondas 5 y 6", () => {
    expect(gloss("He still feels broke.")).toContain("B-R-O-K-E"); expect(gloss("She broke her phone.")).toContain("BREAK");
    expect(gloss("We're going to adopt a puppy next month.")).toContain("FUTURE ADOPT"); expect(gloss("We're going to the park.")).not.toContain("FUTURE"); expect(gloss("I'm going to Paris this summer.")).not.toContain("FUTURE");
    expect(word("It's nice to finally meet you!", "to").states).toEqual(["skipped"]);
    expect(gloss("Can I change my appointment to next Tuesday?")).toMatch(/TUESDAY$/); expect(gloss("I will go to the bank next Tuesday.")).toMatch(/TUESDAY I/);
  });
  it("rondas 7 y 8", () => {
    expect(word("Who left the milk out last night?", "left").states[0]).toBe("missing"); expect(gloss("They left the party.")).toContain("LEAVE");
    expect(gloss("She can't exercise today because her back hurts.")).toContain("HIS/HER"); expect(gloss("Call her back tomorrow.")).toContain("HE/SHE/IT"); expect(gloss("Call her back tomorrow.")).not.toContain("HIS/HER");
    for (const t of ["How long should I cook the eggs?", "I need a long break."]) expect(gloss(t), t).toContain("LONG (TIME)"); expect(gloss("Her hair is long.")).not.toContain("(TIME)");
    for (const w of ["next", "door"]) expect(word("The man next door fixed our fence.", w).states[0]).toBe("missing"); expect(word("Close the door.", "door").states).toEqual(["signed"]);
  });
  it("“seeing anyone” es salir con alguien, no ver", () => { expect(word("Are you seeing anyone right now?", "seeing").states).toEqual(["missing"]); expect(gloss("I am seeing the doctor.")).toContain("SEE"); });
});
