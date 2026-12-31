import { describe, expect, it } from "vitest";
import { buscador } from "../../audit/gramatica";
import { englishToAsl } from "./englishToAsl";

/** Señas de The ASL Dictionary (D-SEN-03): cada una con una oración en la que se muestra y otra, con otro sentido, en la que no. */
const find = buscador(), signs = (t: string) => { const s = englishToAsl(t, find); return s.gloss.filter((g) => g.sign).map((g) => g.sign); };
const CASOS: [sign: string, yes: string, no: string][] = [
  ["but", "I like coffee but I don't like tea.", "I ate nothing but bread."],
  ["with", "I live with my family.", "I eat soup with a spoon."],
  ["new", "I have a new car.", "I live in New York."],
  ["must", "You must wash your hands.", "You must be tired."],
  ["still", "I still live here.", "Please sit still."],
  ["do", "I do my homework at night.", "I do like it."],
  ["some", "I want some bread.", "Some day I will go."],
  ["much", "I don't have much money.", "Thank you very much."],
  ["after", "I go home after school.", "I look after my sister."],
  ["our", "Our house is big.", "Their house is big."],
  ["their", "Their house is big.", "Our house is big."],
  ["turn", "It's my turn.", "Turn left here."],
  ["before (an event)", "Wash your hands before dinner.", "I have never seen this before."],
  ["wash", "I need to wash my clothes.", "I wash my hands."],
  ["since", "I have lived here since last year.", "Since you are here, help me."],
  ["open", "The store is open.", "Open your book."],
  ["just (recently)", "I just ate.", "I just want water."],
  ["until", "Wait until tomorrow.", "Don't go until I call."],
  ["take", "Take your umbrella.", "I take the bus."],
  ["kid", "The kid is happy.", "I'm just kidding."],
  ["happen", "What happened?", "I happen to like it."],
  ["while", "I read while he sleeps.", "I waited for a while."],
  ["lose (an object)", "I always lose my keys.", "I don't want to lose the game."],
  ["light (weight)", "This bag is light.", "Turn on the light."],
  ["call (phone)", "Call me tomorrow.", "They call him Bob."],
  ["park (a car)", "Where can I park my car?", "The kids are at the park."],
  ["mean (meaning)", "What does this word mean?", "My brother is mean."],
  ["break (rest)", "I need a break.", "Don't break the glass."],
  ["train (practice)", "I train every day.", "The train is late."],
  ["order (sequence)", "Put the numbers in the right order.", "I want to order a pizza."],
  ["long (time)", "I waited a long time.", "She has long hair."],
  ["wedding", "The wedding is on Saturday.", "They got married on Saturday."],
  ["wear", "I wear a coat in winter.", "My shoes wear out fast."],
  ["afraid", "I am afraid of dogs.", "I'm afraid not."],
  ["use", "Can I use your phone?", "I used to live in Texas."],
  ["appointment", "I have an appointment tomorrow.", "I have a class tomorrow."],
  ["teach", "My mother teaches math.", "That will teach him a lesson."],
  ["big", "They have a big house.", "He is my big brother."],
  ["answer", "The answer is wrong.", "Please answer the door."],
  ["other", "I want the other book.", "I saw her the other day."],
  ["another", "I want to live in another city.", "I want another cookie."],
  ["meeting", "The meeting is at three.", "I'm meeting my friend at three."],
  // de Lifeprint, solo en este equipo (D-SEN-04)
  ["this", "I like this book.", "It isn't this big."],
  ["here", "She lives here.", "Here is your book."],
  ["his/her", "His name is Tom.", "I saw her."],
  ["tonight", "Are you busy tonight?", "I work at night."],
  ["this morning", "I ate this morning.", "I ate in the morning."],
  ["won't", "He won't eat.", "It won't rain."],
];
describe("señas nuevas del piloto", () => {
  it.each(CASOS)("%s: solo en su sentido", (sign, yes, no) => { expect(signs(yes), yes).toContain(sign); expect(signs(no), no).not.toContain(sign); });
  it("sin la toma, la palabra vuelve a salir como faltante", () => { for (const [sign, yes] of CASOS) expect(englishToAsl(yes, (w) => (w === sign ? null : find(w))).gloss.map((g) => g.sign), yes).not.toContain(sign); });
});
