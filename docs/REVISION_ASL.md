# Qué revisar primero con una persona que domine ASL

Son 100 señas y 20 oraciones. Están en orden: primero las que más se usan y más dudas dejan. Nada de esto está validado: las dudas las anotó Claude mirando imágenes, y Claude no domina ASL.

**Cómo mirar**

1. Abre SignSeal (`pnpm dev`) y entra al enlace de cada fila. Mira a Woman y a Man.
2. Contesta la pregunta con sí, no o "depende". Si está mal, di qué cambiarías.
3. Para dejarlo guardado, usa `/review` (guía en `docs/GUIA_SUPERVISION.md`). Deja elegir los avatares:
   - **App signers:** los que ve cualquiera en la app. Aquí se aprueba o se pide una corrección.
   - **Previous signers:** los de antes, para comparar. Aquí solo se pide una corrección.
   - La página dice siempre cuáles se ven.

**El estado** viene de medidas automáticas. *Roja*: alguna falló. *Amarilla*: ninguna falló, pero nadie la ha confirmado.

El orden mezcla dos cosas: las palabras que más se usan (las "más comunes" de `docs/audit/revision_p22.json` y vocabulario básico elegido a mano) y lo que se vio raro (`docs/audit/revision_videos.json`). No sale de una estadística de uso.

## 100 señas

| N.º | Seña | Estado | Pregunta |
|---|---|---|---|
| 1 | [WATER](http://localhost:5173/words?w=ASLLEX:A_02_031) | Amarilla | ¿Se lee la W en la boca? Un dedo sale doblado de lado. |
| 2 | [HELP](http://localhost:5173/words?w=LP:help) | Roja | ¿La palma de abajo sostiene bien el puño? A ratos gira y las manos se enredan. |
| 3 | [SORRY](http://localhost:5173/words?w=LP:sorry) | Roja | ¿Se acepta con la mano algo abierta, o tiene que ser un puño cerrado? |
| 4 | [NAME](http://localhost:5173/words?w=LP:name) | Roja | ¿Se ven dos dedos sobre dos dedos, con dos golpes? |
| 5 | [MY](http://localhost:5173/words?w=ASLLEX:C_01_060) | Amarilla | ¿La mano llega de verdad al pecho? El clip se corta al llegar. |
| 6 | [YES](http://localhost:5173/words?w=ASLLEX:G_03_074) | Roja | ¿Se entiende el puño que asiente, aunque quede algo abierto? |
| 7 | [NO](http://localhost:5173/words?w=ASLLEX:C_03_041) | Amarilla | ¿Basta con que los dedos se acerquen al pulgar, o tienen que tocarlo? |
| 8 | [LIKE](http://localhost:5173/words?w=ASLLEX:F_03_063) | Amarilla | ¿Se ve que el medio y el pulgar se juntan al salir del pecho? |
| 9 | [WANT](http://localhost:5173/words?w=LP:want) | Amarilla | ¿Los dedos se doblan lo suficiente al acercar las manos? |
| 10 | [NEED](http://localhost:5173/words?w=LP:need) | Amarilla | ¿Se ve un índice doblado, o parece una mano a medio cerrar? |
| 11 | [MOTHER](http://localhost:5173/words?w=ASLLEX:B_02_008) | Amarilla | ¿El pulgar toca el mentón? En Man la mano queda más baja. |
| 12 | [FATHER](http://localhost:5173/words?w=ASLLEX:B_01_077) | Amarilla | ¿El pulgar llega a la frente? El clip solo muestra la mano subiendo. |
| 13 | [FRIEND](http://localhost:5173/words?w=LP:friend) | Amarilla | ¿Se entiende con un solo enganche? Los índices no llegan a tocarse. |
| 14 | [FAMILY](http://localhost:5173/words?w=LP:family) | Roja | ¿Las dos F se mantienen cerradas durante todo el círculo? |
| 15 | [GIRL](http://localhost:5173/words?w=ASLLEX:C_03_073) | Amarilla | ¿El pulgar roza la mejilla? En el avatar no llega. |
| 16 | [BOY](http://localhost:5173/words?w=ASLLEX:B_02_090) | Amarilla | ¿Se ve el gesto de la visera, aunque los dedos no se junten? |
| 17 | [SCHOOL](http://localhost:5173/words?w=LP:school) | Roja | ¿La mano de abajo debe mirar hacia arriba? Aquí las dos miran al cuerpo. |
| 18 | [WORK](http://localhost:5173/words?w=LP:work) | Amarilla | ¿El golpe de muñeca sobre muñeca se ve claro y dos veces? |
| 19 | [HOME](http://localhost:5173/words?w=ASLLEX:B_03_063) | Amarilla | ¿La mano toca junto a la boca y después la mejilla? Queda algo baja. |
| 20 | [LEARN](http://localhost:5173/words?w=LP:learn) | Roja | ¿Se entiende que se toma algo de la palma y se lleva a la frente? |
| 21 | [UNDERSTAND](http://localhost:5173/words?w=LP:understand) | Roja | ¿El índice se abre a la altura correcta, junto a la frente? |
| 22 | [KNOW](http://localhost:5173/words?w=LP:know) | Amarilla | ¿Vale que los dedos toquen el pelo y no la frente? |
| 23 | [THINK](http://localhost:5173/words?w=ASLLEX:C_03_053) | Roja | ¿Se entiende aunque el clip termine justo al llegar a la sien? |
| 24 | [SEE](http://localhost:5173/words?w=ASLLEX:C_02_030) | Roja | ¿Los dedos salen de los ojos? La mano va más abajo. |
| 25 | [SAY](http://localhost:5173/words?w=LP:say) | Roja | ¿El índice toca el mentón? En el avatar queda mucho más abajo. |
| 26 | [SIT](http://localhost:5173/words?w=LP:sit) | Amarilla | ¿Se entiende? Falta la mano derecha: el video la tapa. |
| 27 | [DOCTOR](http://localhost:5173/words?w=LP:doctor) | Roja | ¿La mano toca la muñeca? La de abajo sale girada. |
| 28 | [NURSE](http://localhost:5173/words?w=LP:nurse) | Roja | ¿La mano toca la muñeca? La izquierda cuelga y se aleja. |
| 29 | [HOSPITAL](http://localhost:5173/words?w=LP:hospital) | Roja | ¿La cruz va en el brazo correcto? La mano izquierda sube sin motivo. |
| 30 | [SICK](http://localhost:5173/words?w=ASLLEX:B_01_072) | Roja | ¿Se ven los dedos medios doblados, uno en la frente y otro en el vientre? |
| 31 | [MEDICINE](http://localhost:5173/words?w=LP:medicine) | Amarilla | ¿Se ve el dedo medio doblado que gira en la palma? |
| 32 | [THANK YOU](http://localhost:5173/words?w=ASLLEX:H_02_053) | Roja | ¿La palma termina hacia arriba o puede quedar hacia el cuerpo? |
| 33 | [PLEASE](http://localhost:5173/words?w=ASLLEX:B_02_007) | Roja | ¿El círculo en el pecho tiene el tamaño y la velocidad normales? |
| 34 | [HELLO](http://localhost:5173/words?w=ASLLEX:D_02_055) | Amarilla | ¿El saludo sale de la frente como se hace de verdad? |
| 35 | [GOODBYE](http://localhost:5173/words?w=LP:goodbye) | Roja | ¿El recorrido es natural? La medida dice que se mueve de más o de menos. |
| 36 | [DRINK](http://localhost:5173/words?w=ASLLEX:B_02_012) | Roja | ¿La C llega a la boca y se inclina lo suficiente? |
| 37 | [EAT](http://localhost:5173/words?w=ASLLEX:B_02_002) | Amarilla | ¿La mano debe ir a los labios? Aquí queda en la comisura. |
| 38 | [FOOD](http://localhost:5173/words?w=LP:food) | Amarilla | ¿Las puntas de los dedos se ven juntas? En Man la mano queda baja. |
| 39 | [COFFEE](http://localhost:5173/words?w=LP:coffee) | Roja | ¿Un puño queda encima del otro? En Man están más separados. |
| 40 | [MILK](http://localhost:5173/words?w=ASLLEX:A_01_051) | Amarilla | ¿Se ve que la mano se abre y se cierra? |
| 41 | [TEA](http://localhost:5173/words?w=LP:tea) | Roja | ¿El índice y el pulgar van juntos dentro de la taza? |
| 42 | [BATHROOM](http://localhost:5173/words?w=ASLLEX:A_02_038) | Roja | ¿Se ve la T y la sacudida? El clip es muy corto. |
| 43 | [MORE](http://localhost:5173/words?w=LP:more) | Roja | ¿Las puntas de los dedos se tocan? |
| 44 | [FINISH](http://localhost:5173/words?w=ASLLEX:B_03_025) | Roja | ¿Las manos giran hacia fuera en el momento correcto? |
| 45 | [STOP](http://localhost:5173/words?w=LP:stop) | Amarilla | ¿El canto de la mano tiene que tocar la otra palma? Aquí no llega. |
| 46 | [NOW](http://localhost:5173/words?w=ASLLEX:C_03_062) | Roja | ¿Las manos bajan a la vez y con la forma correcta? |
| 47 | [TODAY](http://localhost:5173/words?w=LP:today) | Roja | ¿Es la seña que se usa hoy para "today", con las dos manos en Y? |
| 48 | [TOMORROW](http://localhost:5173/words?w=ASLLEX:F_02_040) | Roja | ¿El pulgar sale de la mejilla hacia delante? |
| 49 | [YESTERDAY](http://localhost:5173/words?w=ASLLEX:D_01_024) | Roja | ¿El pulgar va hacia atrás por la mejilla? |
| 50 | [TIME](http://localhost:5173/words?w=ASLLEX:B_02_080) | Amarilla | ¿El índice toca la muñeca? Queda algo separado. |
| 51 | [WEEK](http://localhost:5173/words?w=LP:week) | Roja | ¿El índice recorre la palma entera? Las manos se cruzan de más. |
| 52 | [MONTH](http://localhost:5173/words?w=LP:month) | Roja | ¿El índice baja por el otro índice sin separarse? |
| 53 | [YEAR](http://localhost:5173/words?w=LP:year) | Roja | ¿Los puños dan la vuelta uno alrededor del otro? Se ven abiertos. |
| 54 | [NIGHT](http://localhost:5173/words?w=ASLLEX:A_01_003) | Roja | ¿La muñeca se apoya en la otra mano? Al comienzo se mezclan. |
| 55 | [MONDAY](http://localhost:5173/words?w=LP:monday) | Roja | ¿Es una M o una mano en punta? En el video los dedos se juntan. |
| 56 | [SATURDAY](http://localhost:5173/words?w=LP:saturday) | Roja | ¿Se ve una S que gira? |
| 57 | [FRIDAY](http://localhost:5173/words?w=LP:friday) | Amarilla | ¿Se reconoce la F vista desde el dorso? |
| 58 | [MONEY](http://localhost:5173/words?w=LP:money) | Amarilla | ¿Los dedos van juntos al golpear la palma? Aquí la mano queda abierta. |
| 59 | [BUY](http://localhost:5173/words?w=LP:buy) | Amarilla | ¿La palma izquierda queda hacia arriba? Gira de más. |
| 60 | [STORE](http://localhost:5173/words?w=LP:store) | Roja | ¿Los dedos tocan el pulgar en las dos manos? |
| 61 | [BOOK](http://localhost:5173/words?w=ASLLEX:A_01_027) | Roja | ¿Las palmas se juntan planas antes de abrirse? Los dedos quedan curvos. |
| 62 | [READ](http://localhost:5173/words?w=ASLLEX:A_01_022) | Roja | ¿Los dos dedos bajan por la palma sin cruzarla? |
| 63 | [WRITE](http://localhost:5173/words?w=LP:write) | Roja | ¿Se ve que la mano escribe en la palma? |
| 64 | [COLOR](http://localhost:5173/words?w=LP:color) | Roja | ¿Los dedos se mueven sobre el mentón, sin entrar en él? |
| 65 | [HAPPY](http://localhost:5173/words?w=ASLLEX:C_03_078) | Roja | ¿El movimiento en el pecho es suave o se ve un salto? |
| 66 | [TIRED](http://localhost:5173/words?w=LP:tired) | Roja | ¿Los hombros y las manos caen como deben? |
| 67 | [SLEEP](http://localhost:5173/words?w=ASLLEX:B_03_037) | Roja | ¿La mano termina cerrada bajo el mentón? |
| 68 | [HUNGRY](http://localhost:5173/words?w=ASLLEX:C_01_010) | Amarilla | ¿Se ve una C que baja por el pecho? Queda casi plana. |
| 69 | [THIRSTY](http://localhost:5173/words?w=ASLLEX:C_03_071) | Roja | ¿El índice baja por el cuello y no por el pecho? |
| 70 | [HOT](http://localhost:5173/words?w=ASLLEX:F_02_093) | Roja | ¿La mano sale de la boca girando con fuerza suficiente? |
| 71 | [COLD](http://localhost:5173/words?w=LP:cold) | Amarilla | ¿Los puños están cerrados y a la altura correcta? |
| 72 | [GOOD](http://localhost:5173/words?w=LP:good) | Roja | ¿La mano termina en la otra palma o puede quedar en el aire? |
| 73 | [FINE](http://localhost:5173/words?w=ASLLEX:C_01_043) | Roja | ¿El pulgar toca el pecho? |
| 74 | [LOVE](http://localhost:5173/words?w=LP:love) | Roja | ¿Los puños deben ir cerrados sobre el pecho? |
| 75 | [DEAF](http://localhost:5173/words?w=LP:deaf) | Roja | ¿El índice va del oído a la boca, o de la boca al oído? ¿Importa? |
| 76 | [HEARING](http://localhost:5173/words?w=LP:hearing) | Amarilla | ¿El índice gira delante de la boca? Queda más abajo, sobre todo en Man. |
| 77 | [LANGUAGE](http://localhost:5173/words?w=LP:language) | Roja | ¿Las dos L miran al frente hasta el final? La izquierda gira. |
| 78 | [ENGLISH](http://localhost:5173/words?w=LP:english) | Roja | ¿Se ve una mano que toma el dorso de la otra? |
| 79 | [RIGHT](http://localhost:5173/words?w=LP:right) | Roja | ¿Es "correcto" con un índice encima del otro? Aquí quedan cruzados. |
| 80 | [WRONG](http://localhost:5173/words?w=LP:wrong) | Roja | ¿La Y toca el mentón? Queda algo más abajo. |
| 81 | [SAME](http://localhost:5173/words?w=ASLLEX:B_02_009) | Roja | ¿Es la seña de "igual" que se usa más? |
| 82 | [CAN](http://localhost:5173/words?w=ASLLEX:D_03_027) | Amarilla | ¿Los puños van cerrados al bajar? |
| 83 | [WILL](http://localhost:5173/words?w=ASLLEX:F_03_025) | Amarilla | ¿La mano sale de junto a la mejilla? Queda algo más baja. |
| 84 | [NOT](http://localhost:5173/words?w=ASLLEX:E_01_100) | Amarilla | ¿El pulgar sale de debajo del mentón? El clip se corta antes. |
| 85 | [ASK](http://localhost:5173/words?w=LP:ask) | Roja | ¿La mano sale a la altura correcta? Queda más baja. |
| 86 | [HAVE](http://localhost:5173/words?w=ASLLEX:B_03_057) | Amarilla | ¿Las puntas tocan el pecho? El clip es muy corto. |
| 87 | [MAKE](http://localhost:5173/words?w=LP:make) | Roja | ¿Los puños van uno sobre otro y giran? Se ven a medio abrir. |
| 88 | [GIVE](http://localhost:5173/words?w=ASLLEX:F_01_023) | Roja | ¿Las puntas de los dedos van juntas? La mano se ve plana. |
| 89 | [CHANGE](http://localhost:5173/words?w=LP:change) | Roja | ¿Las manos tienen que tocarse al girar? Aquí no llegan. |
| 90 | [FEEL](http://localhost:5173/words?w=LP:feel) | Roja | ¿El dedo medio se dobla hacia el pecho? Se ve recto. |
| 91 | [CLEAN](http://localhost:5173/words?w=ASLLEX:E_03_082) | Roja | ¿La palma de abajo debe quedarse quieta y hacia arriba? Gira. |
| 92 | [RESTAURANT](http://localhost:5173/words?w=LP:restaurant) | Roja | ¿Se ve la R con los dedos cruzados? |
| 93 | [BREAKFAST](http://localhost:5173/words?w=LP:breakfast) | Roja | ¿Son las señas EAT y MORNING? La mano de apoyo queda baja. |
| 94 | [LUNCH](http://localhost:5173/words?w=LP:lunch) | Roja | ¿Se ve la L? Los otros dedos quedan abiertos. |
| 95 | [DOG](http://localhost:5173/words?w=ASLLEX:A_01_056) | Amarilla | ¿Se entiende sin el chasquido? El clip solo muestra la mano subiendo. |
| 96 | [BIRTHDAY](http://localhost:5173/words?w=LP:birthday) | Roja | ¿Se ve el dedo medio que va del mentón al pecho? ¿Es la seña más usada? |
| 97 | [WHITE](http://localhost:5173/words?w=ASLLEX:E_03_046) | Roja | ¿La mano se cierra al salir del pecho? |
| 98 | [KITCHEN](http://localhost:5173/words?w=LP:kitchen) | Amarilla | ¿Se entiende? Las manos se abren y cambian de sitio. |
| 99 | [GOOD NIGHT](http://localhost:5173/words?w=LP:good%20night) | Roja | ¿La mano de abajo se queda quieta? Gira y desaparece. |
| 100 | [LIGHT](http://localhost:5173/words?w=LP:light) | Roja | ¿Cuál de los gestos del clip es la seña, y en qué sentido de "light"? |

## 20 oraciones

El enlace abre la oración ya escrita. Las señas que salen están entre paréntesis.

| N.º | Oración | Pregunta |
|---|---|---|
| 1 | [What is your name?](http://localhost:5173/sentences?text=What%20is%20your%20name%3F) (WHAT YOUR NAME) | ¿La pregunta puede ir al principio, o WHAT debe ir al final? |
| 2 | [My name is Sara.](http://localhost:5173/sentences?text=My%20name%20is%20Sara.) (ME NAME S-A-R-A ME) | ¿Es natural repetir ME al final? |
| 3 | [Do you want help?](http://localhost:5173/sentences?text=Do%20you%20want%20help%3F) (YOU HELP WANT YOU) | ¿El orden es natural? ¿Se entiende que es una pregunta por las cejas? |
| 4 | [Where does your sister live?](http://localhost:5173/sentences?text=Where%20does%20your%20sister%20live%3F) (YOUR SISTER LIVE WHERE) | ¿Las cejas bajan durante toda la pregunta o solo en WHERE? |
| 5 | [I don't like coffee.](http://localhost:5173/sentences?text=I%20don%27t%20like%20coffee.) (I/ME NOT LIKE COFFEE) | ¿Se usa NOT LIKE o la seña propia de "don't like"? |
| 6 | [I love my family.](http://localhost:5173/sentences?text=I%20love%20my%20family.) (I/ME LOVE MY FAMILY) | ¿Los brazos de LOVE se leen bien antes de pasar a MY? |
| 7 | [My mother is a doctor.](http://localhost:5173/sentences?text=My%20mother%20is%20a%20doctor.) (MY MOTHER DOCTOR) | ¿Hace falta señalar a la persona después de MOTHER? |
| 8 | [I will see my doctor on Monday.](http://localhost:5173/sentences?text=I%20will%20see%20my%20doctor%20on%20Monday.) (MONDAY I/ME FUTURE SEE MY DOCTOR) | Si ya se dijo MONDAY, ¿sobra FUTURE? |
| 9 | [If it rains, I will stay home.](http://localhost:5173/sentences?text=If%20it%20rains%2C%20I%20will%20stay%20home.) (IF RAIN I/ME FUTURE STAY HOME) | ¿La pausa y las cejas separan bien la condición del resto? |
| 10 | [I am tired because I worked.](http://localhost:5173/sentences?text=I%20am%20tired%20because%20I%20worked.) (I/ME TIRED WHY I/ME WORK) | ¿Se entiende WHY como "porque"? ¿Falta una seña de terminado en WORK? |
| 11 | [We are going to the store tomorrow.](http://localhost:5173/sentences?text=We%20are%20going%20to%20the%20store%20tomorrow.) (TOMORROW WE GO STORE) | ¿El círculo de WE queda del tamaño normal? |
| 12 | [I have two brothers and one sister.](http://localhost:5173/sentences?text=I%20have%20two%20brothers%20and%20one%20sister.) (I/ME HAVE TWO BROTHER ONE SISTER) | ¿Conviene contar en la mano (primero, segundo) en vez de TWO y ONE? |
| 13 | [He goes to the university.](http://localhost:5173/sentences?text=He%20goes%20to%20the%20university.) (HE/SHE/IT GO UNIVERSITY) | ¿La mano que señala a la persona se entiende? Apunta hacia abajo. |
| 14 | [I am learning sign language.](http://localhost:5173/sentences?text=I%20am%20learning%20sign%20language.) (I/ME LEARN S-I-G-N LANGUAGE) | "Sign" se deletrea porque falta la seña. ¿Cuál debe ser? |
| 15 | [Please help me find my phone.](http://localhost:5173/sentences?text=Please%20help%20me%20find%20my%20phone.) (PLEASE HELP I/ME FIND MY PHONE) | ¿HELP debe moverse hacia quien firma en vez de añadir ME? |
| 16 | [I like pizza but I don't like cheese.](http://localhost:5173/sentences?text=I%20like%20pizza%20but%20I%20don%27t%20like%20cheese.) (I/ME LIKE PIZZA BUT I/ME NOT LIKE CHEESE) | ¿Se ve el contraste entre las dos partes? |
| 17 | [How many children do you have?](http://localhost:5173/sentences?text=How%20many%20children%20do%20you%20have%3F) (HOW MANY CHILD YOU HAVE) | ¿Debe ser CHILDREN y no CHILD? ¿HOW MANY va al final? |
| 18 | [Thank you for your help.](http://localhost:5173/sentences?text=Thank%20you%20for%20your%20help.) (THANK YOU FOR YOUR HELP) | ¿FOR sobra aquí? |
| 19 | [My dog Max is big.](http://localhost:5173/sentences?text=My%20dog%20Max%20is%20big.) (MY DOG M-A-X BIG) | ¿El deletreo del nombre va a buena velocidad? |
| 20 | [Why are you sad?](http://localhost:5173/sentences?text=Why%20are%20you%20sad%3F) (WHY YOU SAD) | ¿La cara acompaña a SAD, además de preguntar? |

## Lo que sigue pendiente de `docs/PREGUNTAS_ASL.md`

Son las 40 preguntas de gramática de ese archivo y ninguna tiene respuesta todavía. Las primeras son las que más oraciones cambian.

| N.º | Oración | ¿A? | ¿O B? |
|---|---|---|---|
| 1 | I will see my doctor on Monday. | MONDAY I FUTURE SEE MY DOCTOR | I FUTURE SEE MY DOCTOR MONDAY |
| 2 | I will stay home if it rains. | IF RAIN, I FUTURE STAY HOME | I FUTURE STAY HOME IF RAIN |
| 3 | I like coffee but I don't like tea. | BUT, con los índices que se cruzan | UNDERSTAND, que las glosas reales usan tanto o más |
| 4 | I don't like coffee. | I NOT LIKE COFFEE, con la cabeza que niega | La seña DON'T-LIKE es la única natural |
| 5 | Where did your sister go? | YOUR SISTER GO WHERE | WHERE YOUR SISTER GO |
| 6 | Where does your sister live? | Las cejas abajo solo en WHERE, al final | Cejas abajo y cabeza algo adelante en toda la pregunta, o desde el verbo |
| 7 | Do you like pizza? | YOU LIKE PIZZA YOU | YOU LIKE PIZZA, sin repetir YOU |
| 8 | I am tired because I worked. | I TIRED WHY I WORK, con las cejas arriba en WHY | I TIRED BECAUSE I WORK, con otra seña |
| 9 | He is sad because his dog is lost. | Cejas arriba en WHY, cuando uno mismo contesta | Cejas abajo, o sin gesto fijo |
| 10 | I was sick. | PAST I SICK, o I PAST SICK | I SICK, y que el contexto diga cuándo |
| 11 | I ate pizza. | I EAT PIZZA | I FINISH EAT PIZZA |
| 12 | I've never seen snow. | I NEVER SEE SNOW | Con FINISH |
| 13 | She has been sick for two weeks. | SHE SICK UP-TO-NOW TWO WEEK | SHE SICK TWO WEEK, o con ALTOGETHER |
| 14 | I'm going to the store. | I GO STORE | STORE I GO |
| 15 | How many brothers do you have? | HOW-MANY BROTHER YOU HAVE | BROTHER YOU HAVE HOW-MANY |
| 16 | I may go tomorrow. | TOMORROW I MAYBE GO | TOMORROW I POSSIBLE GO, o CAN |
| 17 | This is my book. | Señalar hacia abajo con una mano, como en Lifeprint | Tocar la palma con el índice, como en el video de The ASL Dictionary |
| 18 | I will help you tomorrow. | TOMORROW I FUTURE HELP YOU | TOMORROW I HELP YOU, sin FUTURE |
| 19 | I have to work. | I NEED WORK | I MUST WORK, distinta de NEED |
| 20 | You must wash your hands. | MUST, un golpe con el índice doblado | NEED, con dos golpes |
| 21 | You should see a doctor. | YOU NEED SEE DOCTOR | SHOULD necesita dos golpes suaves; con NEED se entiende una orden |
| 22 | There is a dog in the park. | HAVE DOG PARK | PARK DOG THERE (se señala) |
| 23 | It might rain. | MAYBE RAIN | RAIN MAYBE |
| 24 | I want to go too. | I WANT GO SAME | "Too" necesita otra seña (ME-TOO o ALSO) |
| 25 | My sister's dog is big. | MY SISTER DOG BIG basta | Hace falta HER después de SISTER |
| 26 | I bought bread and milk. | I BUY BREAD MILK, con una pausa | I BUY BREAD AND MILK |
| 27 | I was tired, so I slept. | "So" se deja al contexto | Hace falta una seña para "so" |
| 28 | If it rains, I will stay home. | IF RAIN, I STAY HOME | SUPPOSE RAIN, I STAY HOME |
| 29 | When I was a child, I lived in Texas. | PAST I CHILD, I LIVE TEXAS | HAPPEN I CHILD, I LIVE TEXAS |
| 30 | My father is not here. | Basta con girar la cabeza en lo negado | También bajan las cejas |
| 31 | He is taller than me. | HE MORE TALL THAN I | Se muestran las dos alturas en el espacio |
| 32 | Three weeks ago I met him. | THREE WEEK PAST I MEET HE | THREE-WEEKS-AGO en una sola seña |
| 33 | I have been to Texas. | I FINISH TOUCH TEXAS | I GO TEXAS FINISH |
| 34 | She is ten years old. | SHE OLD TEN | SHE AGE-TEN, en una sola seña desde el mentón |
| 35 | I went there last week. | WEEK con el movimiento normal se entiende | Sin el movimiento hacia atrás, WEEK dice otra cosa |
| 36 | I like the present (en Look up y Words). | La seña con las dos manos en Y es "ahora" | También se entiende como regalo |
| 37 | I want to live in another city. | ANOTHER es la misma seña que OTHER | Son dos señas |
| 38 | I need a break. | BREAK (REST), la seña nueva | REST, u otra seña |
| 39 | She would help you. | SHE HELP YOU, sin nada por "would" | WILL u otra forma de mostrar que es solo una idea |
| 40 | He won't eat. | WON'T, la misma seña que negarse | NOT o FUTURE NOT si solo es algo que no va a pasar |

También faltan las 42 señas nuevas de `docs/SENAS_PILOTO.md`: si cada una es la seña de esa palabra en ese sentido.

## Señas que cambiarían de estado con los avatares de la app

El banco mide los avatares anteriores. Lo repetimos con los de la app en un informe aparte, **sin cambiar ningún estado**. Cambiarían 38:

| Seña | Hoy | Pasaría a | Qué falla ahora | Qué fallaría |
|---|---|---|---|---|
| ACCENT | Roja | Amarilla | recorrido 0,809 (Woman), recorrido 0,670 (Man) | nada |
| BEST FRIEND | Roja | Amarilla | recorrido 0,790 (Woman), recorrido 0,763 (Man) | nada |
| BLOUSE | Roja | Amarilla | contacto con el cuerpo (Man), recorrido 0,742 (Man) | nada |
| FOUR DOLLARS | Roja | Amarilla | recorrido 0,794 (Woman), recorrido 0,693 (Man) | nada |
| HEALTHY | Roja | Amarilla | recorrido 0,778 (Man) | nada |
| LIVE | Roja | Amarilla | recorrido 0,796 (Man) | nada |
| PLEASE | Roja | Amarilla | recorrido 0,783 (Man) | nada |
| SIX DOLLARS | Roja | Amarilla | recorrido 0,782 (Woman), recorrido 0,732 (Man) | nada |
| ADOPT | Roja | Amarilla | recorrido 0,777 (Man) | nada |
| AGENT MARKER | Roja | Amarilla | recorrido 0,798 (Man) | nada |
| ATHLETE | Roja | Amarilla | recorrido 0,788 (Man) | nada |
| BIOLOGIST | Roja | Amarilla | recorrido 0,791 (Man) | nada |
| BREAK | Roja | Amarilla | recorrido 0,750 (Man) | nada |
| BROKEN | Roja | Amarilla | recorrido 0,756 (Man) | nada |
| CHEAP | Roja | Amarilla | mano dentro del cuerpo (Man) | nada |
| COOKIES | Roja | Amarilla | recorrido 0,797 (Man) | nada |
| DEATH | Roja | Amarilla | recorrido 0,808 (Man) | nada |
| DOZEN | Roja | Amarilla | recorrido 0,694 (Man) | nada |
| EIGHT DOLLARS | Roja | Amarilla | recorrido 0,788 (Man) | nada |
| GEOMETRY | Amarilla | Roja | nada | recorrido 1,211 (Woman) |
| GIVE | Roja | Amarilla | recorrido 0,782 (Woman), recorrido 0,626 (Man) | nada |
| HONOR | Roja | Amarilla | salto (Woman) | nada |
| LATE | Roja | Amarilla | recorrido 0,805 (Man) | nada |
| LOYAL | Roja | Amarilla | contacto con el cuerpo (Man) | nada |
| MARRIED | Roja | Amarilla | recorrido 0,809 (Man) | nada |
| ME | Roja | Amarilla | salto (Woman), salto (Man) | nada |
| NEXT MONTH | Roja | Amarilla | contacto con la cara (Woman) | nada |
| PAIN THROAT | Roja | Amarilla | recorrido 0,770 (Man) | nada |
| PANTRY | Roja | Amarilla | recorrido 0,800 (Man) | nada |
| PRIDE | Roja | Amarilla | recorrido 0,752 (Man) | nada |
| RESURRECTION | Roja | Amarilla | salto (Woman), salto (Man) | nada |
| RETAIL | Roja | Amarilla | recorrido 0,695 (Man) | nada |
| RUN | Roja | Amarilla | recorrido 0,806 (Man) | nada |
| STORE | Roja | Amarilla | recorrido 0,690 (Man) | nada |
| THERMOMETER | Roja | Amarilla | recorrido 0,760 (Man) | nada |
| THREE FIFTY DOLLARS | Roja | Amarilla | recorrido 0,721 (Man) | nada |
| TIE | Roja | Amarilla | recorrido 0,643 (Man) | nada |
| WRESTLING | Roja | Amarilla | recorrido 0,631 (Man) | nada |
