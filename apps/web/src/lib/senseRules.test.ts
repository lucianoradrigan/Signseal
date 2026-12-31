/** Bloque 1 de docs/CICLO_RECURSOS.md: por palabra con varios sentidos, una oración con el sentido del video ("", si no se muestra nunca) y al menos una con otro. En la segunda la seña no puede salir */
import { describe, expect, it } from "vitest";
import { buscador } from "../../audit/gramatica";
import { englishToAsl } from "./englishToAsl";
import { OWN_SENSES, SENSE_RULES } from "./senseRules";
import { SENSES } from "./wordSenses";

const T = `watch|My watch is new.|Let's watch a movie.|They watch TV every night.
like|I like pizza.|He runs like a dog.|It smells like rain.
can|I can swim.|I opened a can of soup.
right|You are right.|Turn right at the store.|I want to go right now.
light|Turn off the light.|This box is light.|I want a light jacket.
kind|My aunt is kind.|What kind of dog is it?|He is kind of tired.
mean|My boss is mean.|What does it mean?|I mean it.
run|I run every day.|My uncle will run a business.|The water is running.|I ran out of milk.
park|I want to go to the park.|You can park the car.
present|The past and the present are different.|I bought her a present.|He will present his work.
fall|I love the fall leaves in the fall.|Don't fall down.|The fall hurt him.
may|My birthday is in May.|
left||Turn left at the light.|There is no food left.
back||My back hurts.|I will come back soon.
well||She sings well.|The well is deep.
play|The kids play outside.|I play the piano.|We saw a play.
break|Don't break the window.|I need a break.|They want to break up.
fine|I'm fine.|I paid a fine.
leave|I leave at nine.|I left my phone at home.|Leave me alone.
call|Can you call him over?|I will call my mom.
hard|The test is hard.|The bed is hard.|She works hard.
cold|It is cold today.|I have a cold.
book|I read a book.|I want to book a room.
free|They set him free.|The coffee is free.|Are you free on Friday?
check|Please check the door.|I paid with a check.|We check in at noon.
rock|He sat on a rock.|I like rock music.
spring|I love flowers in the spring.|A spring broke in my bed.
train|The train is late.|They train dogs.
date|She is on a date.|What is the date today?
save|I want to save money.|The doctor will save him.
order|I want to order pizza.|Put the names in order.
match|My shoes match my dress.|We won the match.
second|Wait a second.|This is my second job.
bat|A bat flew in the cave.|He has a baseball bat.|I saw a bat.
fly|I fly to Texas tomorrow.|There is a fly in my soup.|Birds fly south.
trip|The trip was fun.|Don't trip on the rug.
get|I got a gift.|I get tired at night.|I will get home late.
stand|Please stand here.|I can't stand him.
hit|He hit the ball.|The song was a hit.
change|I want to change my name.|Do you have change for a dollar?
move|We will move to Texas.|That was a good move.
show|Show me your book.|I like this show.
line|They are in line.|Draw a line.|The phone line is busy.
cool|The air is cool.|Your car is cool.
fair||Life is not fair.|We went to the fair.
wave||Wave to your grandma.|A big wave hit the boat.
waves|The waves at the beach are big.|He waves goodbye.
state|Texas is a big state.|Please state your name.
class|My class is at nine.|He flies first class.
drop|Don't drop the glass.|I will drop the class.|I need a drop of milk.
catch|Catch the ball.|I don't want to catch a cold.|We need to catch the bus.
major|My major is math.|This is a major problem.
minor|My minor is music.|It was a minor accident.
land|He bought the land.|The plane will land soon.
lie|He told a lie.|I want to lie down.
sink|The sink is broken.|The boat will sink.
tie|He wears a red tie.|Tie your shoes.
live|I live in Texas.|We saw live music.
party|The party is on Friday.|Which political party do you like?
plant|I bought a plant.|He works at a power plant.|I will plant a tree.
rest|You should rest today.|Eat the rest of the pizza.
rose|He gave her a rose.|The sun rose at six.
star|I see a star in the sky.|She is a movie star.
store|I'm at the store.|You can store food here.
suit|He has a black suit.|He won the suit in court.
table|The table is big.|Read the table of contents.
toast|I eat toast with butter.|He made a toast.
glass|The table is made of glass.|I want a glass of water.
glasses|I wear glasses.|Two glasses of wine, please.
hot|The soup is hot.|That guy is hot.
cut|I will cut the paper.|I cut my finger.|He cut class.
draw|I like to draw.|The game was a draw.
drive|I drive to work.|The hard drive is full.
dress|I like your dress.|
duck|The duck is white.|You have to duck.
engaged|They are engaged.|The students are engaged in class.
fire|The fire is hot.|They will fire him.
funny|The movie was funny.|The milk smells funny.
key|I lost my key.|The key to success is work.
lose|I hate to lose a game.|I don't want to lose my keys.
lost|I lost my wallet.|We lost the game.|She lost weight.
mad|He is mad today.|The mad scientist is old.
mouse|I saw a mouse in the kitchen.|My computer mouse is broken.
number|Write your phone number.|A number of people came.
power|The king has the power to help.|The power went out in the storm.
pool|They play pool.|The pool behind my house is cold.
shower|I need a shower.|We went to a baby shower.
sick|I am sick.|I am sick of it.
skip|Don't skip class.|I will skip dessert.
spell|How do you spell your name?|The witch has a magic spell.
stage|She is on stage.|This is the first stage of the plan.
staple|Staple the papers.|Rice is a staple food.
step||Take one step.|Watch your step.
story|Tell me a story.|I live in a two story house.
tear|Don't tear the paper.|I saw a tear on her face.
track|He runs track.|The train is on track.
will|I will go.|My grandfather left a will.
wind|The wind is strong.|Please wind the clock.
country|Texas is not a country.|I like country music.
block|I will block him.|Walk one block.
bright|The sun is bright.|He is a bright student.
bug|I saw a bug.|There is a bug in the computer program.
button|My shirt needs a button.|Press the button.
cap|He wears a red cap.|Where is the bottle cap?
card|I need a birthday card.|Do you want to play a card game?
cast|She has a cast on her arm.|The cast of the movie is good.
chips|I want chips.|They make computer chips.
coach|The coach is nice.|We flew coach.
cross|She wears a gold cross.|Don't cross the street.
current||What is your current job?|The river has a strong current.
return||I will return tomorrow.
post||I will post a picture.
kiss||Give me a kiss.
degree|She has a college degree.|It is one degree outside.
diet|I'm on a diet.|A dog needs a good diet.
exercise|I exercise every day.|Do the math exercise.
face|Wash your face.|You must face the problem.
field|The cows are in the field.|What field do you work in?
file|Put the paper in the file.|Delete the file.
fit|The shoes fit.|He is very fit.
grave|We visited his grave.|He is in grave danger.
gross|The food is gross.|What is your gross income?
gum|I want gum.|
head|My head hurts.|He is the head of the school.|We should head home.
long|Her hair is long.|I long for summer.
mine|It is mine.|He works in a coal mine.
odd|That is odd.|Three is an odd number.
offense|The team has a good offense.|No offense.
patient|She is patient with kids.|The patient is in the hospital.
program|I like that program.|I program computers.
reserves|He is in the army reserves.|The reserves of oil are low.
safe|We are safe.|The money is in the safe.
season|Summer is my favorite season.|The football season is long.
share|Please share the cake.|I want my share.
sweet|The cake is sweet.|You are sweet.
taste|Taste the soup.|She has good taste in music.
turkey|We eat turkey.|I want to visit Turkey.
against|I am against war.|Put the chair against the wall.
bear|I saw a bear.|I can't bear it.
seal|The seal swims in the ocean.|Seal the envelope.
short|The movie was short.|He is short.
tall|My brother is tall.|
full|I'm full.|The class was full.
shot|I got a flu shot.|He took a shot at the basket.
shoot|He can shoot the ball.|Don't shoot the deer.
throw|Throw the ball.|He will throw a party.
floor|The floor is wet.|My office is on the second floor.
ball|The dog has a ball.|Cinderella went to the ball with the prince.
paper|I need paper.|I have to write a paper.
water|I drink water.|Please water the plants.
fast|My car is fast.|Many people fast for Ramadan.
points|We won by ten points.|He points at me.
march|My birthday is in March.|We will march for peace.
foster|She is a foster parent.|We want to foster peace.
honey|I like honey.|Hi honey, I'm home.
work|I work today.|My phone doesn't work.
time|What time is it?|I had a good time.
point||What is the point?|Don't point at me.
cricket||I saw a cricket.|They play cricket.
pretty|She is pretty.|I am pretty tired.
one|I want one dog.|Which one do you like?
but|I like coffee but I don't like tea.|I ate nothing but bread.
with|I live with my family.|I eat soup with a spoon.
new|I have a new car.|I live in New York.
still|I still live here.|Please sit still.
do|I do my homework at night.|
some|I want some bread.|Some day I will go.
much|I don't have much money.|Thank you very much.
after|I go home after school.|I look after my sister.
turn|It's my turn.|Turn left here.
wash|I need to wash my clothes.|I wash my hands.
since|I have lived here since last year.|Since you are here, help me.
open|The store is open.|Open your book.
until|Wait until tomorrow.|Don't go until I call.
take|Take your umbrella.|I take the bus.
kid|The kid is happy.|I'm just kidding.
happen|What happened?|I happen to like it.
while|I read while he sleeps.|I waited for a while.
wear|I wear a coat in winter.|My shoes wear out fast.|He wears glasses.
afraid|I am afraid of dogs.|I'm afraid not.|I'm afraid the store is closed.
use|Can I use your phone?|I used to live in Texas.|It's no use.
teach|My mother teaches math.|That will teach him a lesson.
big|They have a big house.|He is my big brother.|It's not a big deal.
answer|The answer is wrong.|Please answer the door.
other|I want the other book.|I saw her the other day.|They love each other.
another|I want to live in another city.|I want another cookie.
meeting|The meeting is at three.`.split("\n").map((l) => l.split("|"));

const find = buscador(), word = (s: string, w: string) => { const x = englishToAsl(s, find), re = new RegExp(`^(?:${w}|${IRR[w] ?? w}|${w.replace(/e$/, "").replace(/y$/, "")}\\w{0,4}|${w}${w.at(-1)}\\w+)$`, "i"); return x.words.filter((y) => re.test(y.text)); };
const IRR: Record<string, string> = { run: "ran", break: "broke", leave: "left", fly: "flew", get: "got", left: "left", catch: "caught", lie: "lies" };
/** las palabras con otra toma para ese otro sentido (D-SEN-03) pueden mostrarla: se comprueba que sea esa */
/** de verdad se muestra la seña del diccionario: ni deletreada ni omitida */
const shown = (y: { states: string[] }) => ["signed", "changed", "simplified", "replaced"].includes(y.states[0]);

describe("palabras con varios sentidos", () => {
  it.each(T.map((x) => [x[0], x] as const))("%s", (w, [, bien, ...mal]) => {
    const other = mal.filter(Boolean);
    if (bien) { const y = word(bien, w); expect(y.length, bien).toBeGreaterThan(0); expect(y.some(shown), bien).toBe(true); }
    for (const s of other) { const y = word(s, w); expect(y.length, s).toBeGreaterThan(0); expect(y.filter((z) => shown(z) && z.rules.every((r) => r !== "G44") && !(OWN_SENSES[w] && z.sense === OWN_SENSES[w].sense)).map((z) => z.text), s).toEqual([]); for (const z of y) if (z.states[0] === "missing") expect(z.tip, s).toBeTruthy(); }
  });
  it("cada palabra con regla tiene su prueba", () => { const con = new Set(T.map((x) => x[0])); expect([...Object.keys(SENSE_RULES), ...Object.keys(SENSES)].filter((w) => !con.has(w) && find(w))).toEqual([]); });
});
