/**
 * Draft (Text to ASL): lo que hace falta saber del inglés para decidir qué pasa con cada palabra. Listas cerradas, sin gramática de ASL: eso está en
 * `englishToAsl.ts` y sus reglas, en `aslRules.ts`. Una palabra que no está aquí se trata como un sustantivo.
 */
const set = (s: string) => new Set(s.trim().split(/\s+/));
export const ARTICLE = set("a an the"), BE = set("am is are 'm 're"), WAS = set("was were"), DO = set("do does did"), HAVE = set("have has had 've");
export const SUBJECT = set("i you he she it we they"), WH = set("what where when who why how which whose");
export const POSSESSIVE = set("my your his her its our their"), DEMO = set("this that these those");
export const DAY = set("monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays");
export const MONTH = set("january february march april may june july august september october november december");
export const PART = set("morning afternoon evening night"), PERIOD = set("week weekend month year summer winter spring fall semester"), SEASON = set("summer winter spring fall");
export const QUANTITY = set("many some several few both all two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand million");
export const NUMBER = set("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million");
export const MODAL = set("will 'll would 'd can could should must may might");
export const NEGATIVE = set("don't doesn't didn't isn't aren't wasn't weren't haven't hasn't hadn't wouldn't shouldn't couldn't mustn't ain't");
export const PREP = set("of in on at for with from about by to into onto under over behind near between through without against around inside outside above below after before during until since off across along");
export const PLACE_PREP = set("in on at into onto under over behind near between inside outside above below through around across along by off down up out");
/** lo que no se puede contar: no lleva MANY */
export const MASS = set("water milk coffee tea money time work homework food bread rice sugar salt snow rain music help fun love traffic information news energy cheese butter juice soup meat furniture luggage advice space noise sleep");
/** lugares a los que se llega con in/at/on; una lengua o una clase no lo son */
export const ADJ = set(`hungry thirsty tired sick happy sad angry busy ready deaf hearing hot cold excited nervous scared bored good bad nice big small tall short long old young new late early beautiful pretty ugly
 easy hard difficult fast slow funny smart kind mean right wrong light dark heavy full empty clean dirty warm cool wet dry open closed expensive cheap free fine great okay ok sure sorry afraid proud married single
 important interesting boring different same true false strong weak quiet loud lazy shy rich poor safe dangerous delicious sweet spicy lost broken red blue green yellow black white brown pink purple orange gray grey
 cloudy sunny rainy snowy windy favorite best better worse worst alone awake asleep dead alive sore hurt surprised worried confused jealous lonely wonderful amazing terrible awful perfect possible impossible famous
 friendly polite rude honest healthy crazy available upset mad glad cute comfortable fair thin fat bright soft`);
export const ADVERB = set("always never sometimes often usually again too also very really so just still already here there now maybe soon later together almost only even fast slowly well quite pretty please not today tonight yesterday tomorrow ever yet away back home early late hard outside inside");
export const INTENSE = set("very really so too quite extremely super");
/** lo que en inglés se escribe con "it is" y no señala nada: tiempo, clima, hora */
export const WEATHER = set("cold hot warm cool raining snowing sunny cloudy windy rainy snowy dark late early monday tuesday wednesday thursday friday saturday sunday time today tomorrow noon midnight summer winter spring fall okay ok fine easy hard difficult important possible impossible nice fun great good bad true far close expensive one two three four five six seven eight nine ten eleven twelve");
/** verbos que llevan "to" dentro de su movimiento: dirección o persona a quien va la acción */
export const TOWARD = set("go come give send talk listen speak drive fly walk run move write tell explain show return travel bring take ride belong introduce sing read respond reply point get throw pass deliver sell pay jog bike swim teach say apologize lie lend mail email");
/** lugares que en inglés llevan varias palabras */
export const PLACES = ["in front of", "on top of", "next to", "close to", "in the middle of", "across from", "in back of"];
/** preposición que va dentro del verbo */
export const INSIDE: Record<string, string> = { look: "at", listen: "to", wait: "for", talk: "to with", ask: "for", pay: "for", laugh: "at", yell: "at", point: "at", stare: "at", search: "for", chat: "with", arrive: "at in", get: "on off in out", put: "on in", take: "off", turn: "on off", think: "of about", dream: "of about", smile: "at", care: "about for", apply: "for", call: "from", fly: "from" };

const VERBS = `exchange attend avoid collect connect dress fill fold greet heat include lift lock measure mix offer pack pour protect prove raise reach realize recognize refuse remove repair scare scream sign solve steal stretch succeed sweep teach thank touch translate trust try use vote wake wash wear weigh whisper win wipe wish wonder worry wrap happen matter accept add agree allow apologize apply argue arrive ask bake be become begin believe belong bike bite blow borrow break bring brush build burn buy call camp cancel care carry catch celebrate change chat check choose clean climb close
 come communicate compare complain continue cook copy cost cough count cry cut dance decide deliver depend describe die disappear disagree discuss dive do draw dream drink drive drop earn eat email end enjoy enter exercise explain fail fall feed feel
 fight find finish fish fix fly follow forget forgive get give go graduate grow guess hate have hear help hide hike hit hold hope hug hunt hurry hurt ignore improve interpret introduce invite jog join jump keep kick kill kiss knock know laugh lead learn
 leave lend let lie like listen live look lose love mail make marry mean meet miss move need notice open order paint park pass pay pick plan play point practice pray prefer prepare promise pull push put quit rain read receive relax remember rent repeat
 reply rest return ride run save say search see sell send share shop shout show shower sing sit skate skip sleep smell smile smoke sneeze snow speak spell spend stand start stay steal stop study suggest support surprise swim take talk taste teach tell text
 thank think throw touch train travel trip try turn understand use vacuum visit wait wake walk want warn wash watch wear win wish wonder work worry write yell sign retire bark cough fold rake dress eat`;
export const VERB = set(VERBS);
const IRREGULAR = `ate:eat eaten:eat was:be were:be been:be became:become began:begin begun:begin bit:bite blew:blow broke:break broken:break brought:bring built:build bought:buy caught:catch chose:choose chosen:choose came:come cost:cost cut:cut
 drew:draw drawn:draw drank:drink drunk:drink drove:drive driven:drive fell:fall fallen:fall fed:feed felt:feel fought:fight found:find flew:fly flown:fly forgot:forget forgotten:forget forgave:forgive got:get gotten:get gave:give given:give went:go gone:go
 grew:grow grown:grow had:have has:have heard:hear hid:hide hit:hit held:hold hurt:hurt kept:keep knew:know known:know led:lead left:leave lent:lend let:let lost:lose made:make meant:mean met:meet paid:pay put:put quit:quit read:read rode:ride
 ridden:ride ran:run said:say saw:see seen:see sold:sell sent:send sang:sing sung:sing sat:sit slept:sleep spoke:speak spoken:speak spent:spend stood:stand stole:steal swam:swim swum:swim took:take taken:take taught:teach told:tell thought:think
 threw:throw thrown:throw understood:understand woke:wake wore:wear worn:wear won:win wrote:write written:write did:do done:do does:do dying:die lying:lie`;
export const PAST: Record<string, string> = Object.fromEntries(IRREGULAR.trim().split(/\s+/).map((x) => x.split(":")));
const PEOPLE: Record<string, string> = { children: "child", kids: "kid", men: "man", women: "woman", feet: "foot", teeth: "tooth", mice: "mouse", wives: "wife", knives: "knife", leaves: "leaf", shelves: "shelf", lives: "life", people: "people" };
/** siempre en plural en inglés: no pierden nada */
const ALWAYS_S = set("pants glasses clothes scissors news shorts jeans physics politics always perhaps yes this his its us plus bus class glass dress boss address business gas kiss miss guess princess tennis thanks christmas less mess gymnastics mathematics series species chess grass cross pass across");

/** la base de un verbo conjugado, o null. `how`: qué terminación llevaba */
export function verbOf(w: string): { base: string; how: "past" | "ing" | "s" } | null {
  if (PAST[w]) return { base: PAST[w], how: w === "has" || w === "does" ? "s" : w === "dying" || w === "lying" ? "ing" : "past" };
  const pick = (c: string[]) => c.find((x) => VERB.has(x));
  if (/^.?(ing|ed)$/.test(w)) return null;
  if (/ing$/.test(w)) { const r = w.slice(0, -3), b = pick([r, `${r}e`, r.replace(/(.)\1$/, "$1")]); return b ? { base: b, how: "ing" } : null; }
  if (/ed$/.test(w)) { const r = w.slice(0, -2), b = pick([r, `${r}e`, r.replace(/i$/, "y"), r.replace(/(.)\1$/, "$1")]); return b ? { base: b, how: "past" } : null; }
  if (/s$/.test(w) && !ALWAYS_S.has(w)) { const b = pick([w.slice(0, -1), ...(/(s|x|z|ch|sh|o)es$/.test(w) ? [w.slice(0, -2)] : []), w.replace(/ies$/, "y")]); return b ? { base: b, how: "s" } : null; }
  return null;
}
/** el singular de un plural, o null */
export function singular(w: string): string | null {
  if (PEOPLE[w]) return PEOPLE[w] === w ? null : PEOPLE[w];
  if (ALWAYS_S.has(w) || !/[^su'i]s$/.test(w) || w.length < 4) return null;
  if (/ies$/.test(w)) return w === "movies" || w === "cookies" || w === "pies" || w === "ties" ? w.slice(0, -1) : w.replace(/ies$/, "y");
  if (/(ch|sh|x|ss|zz)es$/.test(w) || ["potatoes", "tomatoes", "buses", "heroes"].includes(w)) return w.slice(0, -2);
  return w.slice(0, -1);
}
/** escritas sin apóstrofo, como en un mensaje de teléfono. "ill", "well", "were" y "its" son otras palabras y no se tocan */
export const BARE: Record<string, string> = Object.fromEntries("dont cant wont didnt doesnt isnt arent wasnt werent havent hasnt couldnt shouldnt wouldnt".split(" ").map((x) => [x, x.replace(/t$/, "'t")]));
export const JOINED: Record<string, [string, string]> = { im: ["i", "'m"], ive: ["i", "'ve"], youre: ["you", "'re"], theyre: ["they", "'re"], hes: ["he", "'s"], shes: ["she", "'s"], thats: ["that", "'s"], whats: ["what", "'s"], wheres: ["where", "'s"], theres: ["there", "'s"], youve: ["you", "'ve"], theyll: ["they", "'ll"], youll: ["you", "'ll"] };
/** la base de un comparativo o superlativo: taller → tall */
export function degree(w: string): { base: string; most: boolean } | null { const m = /^(.*?)(er|est)$/.exec(w); if (!m) return null; const r = m[1], b = [r, `${r}e`, r.replace(/i$/, "y"), r.replace(/(.)\1$/, "$1")].find((x) => ADJ.has(x)); return b && b !== w ? { base: b, most: m[2] === "est" } : null; }
/** 25 → "twenty five" */
export function numberWords(w: string): string | null {
  if (!/^\d{1,7}$/.test(w)) return null; const n = +w, one = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), tens = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  return n < 20 ? one[n] : n < 100 ? tens[Math.floor(n / 10)] + (n % 10 ? ` ${one[n % 10]}` : "") : n === 100 ? "one hundred" : n === 1000 ? "one thousand" : n === 1000000 ? "one million" : null;
}
/** expresiones que no se entienden palabra por palabra y de las que no hay seña */
export const IDIOMS = ["no one", "all the time", "make sure", "here you go", "go off", "break down", "had better", "'d better", "how about", "what about", "give up", "find out", "pick up", "turn on", "turn off", "look up", "grow up", "hurry up", "work out", "make up", "break up", "show up", "run out of", "as soon as", "at least", "of course", "take a break", "get along", "right away", "take care of", "come on", "how come", "go ahead", "each other", "never mind", "by the way", "look forward to", "next door"];
/** nombres propios frecuentes: solo hacen falta al principio de la oración, donde toda palabra lleva mayúscula */
export const NAMES = set(`sara sarah maria anna ana emma olivia sophia mia lucy laura linda karen lisa nancy julia julie kate katie jane mary emily grace hannah chloe zoe amy rachel susan carol diana elena rosa carmen sofia isabel john james michael mike david
 daniel dan robert bob william bill tom thomas joe joseph jack peter paul mark luke matt matthew andrew andy alex ben sam samuel chris kevin brian eric steve steven jose juan carlos luis pedro pablo miguel jorge ryan jason adam noah liam ethan leo max henry george
 charlie oscar tony nick kim lee jenny jessica megan ashley nicole amanda betty helen alice ruth`);
