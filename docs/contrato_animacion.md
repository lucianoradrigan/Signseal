# Contrato de animación (I3)

Es el único formato que hay entre el **solver** (`packages/asl-core/src/rig/`) y los **dibujantes** (figura Simple,
GLB Woman/Man). Las vistas Skeleton y Classic no lo usan: dibujan los landmarks directamente.

## Esqueleto y espacio

- **Unidades y ejes:** metros; Y arriba; el avatar mira a **+Z**; su izquierda está en **+X** (en pantalla, su mano
  derecha queda a la izquierda).
- **Reposo:** pose en T con marcos locales identidad. Cada hueso apunta por su eje de reposo (`skeleton.ts`, `BONES[i].dir`).
- **Nombres:** VRM Humanoid. Son `hips`, `spine`, `chest`, `neck`, `head`. Por lado (`left*`/`right*`): `Shoulder`,
  `UpperArm`, `LowerArm`, `Hand`, `Thumb{Metacarpal,Proximal,Distal}` y `{Index,Middle,Ring,Little}{Proximal,Intermediate,Distal}`.
- **Huesos extra** (no VRM): `{Index,Ring,Little}Metacarpal`, para el arco de la palma, hoy a 0° (D-I3-07); y los nodos
  `*Tip`.
- **Proporciones del maniquí:** brazo 0,28 m; antebrazo 0,25 m; mano 0,095 m (mediana de 205 manos de plantilla,
  D-I3-07); hombros con `SHOULDER_WIDTH`; nariz en `HEAD_NOSE` = [0, 0,03, 0,10] desde `head`.

## Pose

```ts
interface RigPose {
  rot: Q[];                      // cuaternión LOCAL [x,y,z,w] por hueso, índice BONE_INDEX
  root: V3;                      // traslación de hips (hoy fija)
  face: Record<string, number>;  // pesos ARKit 0..1 (18 claves, FACE_KEYS)
  touch?: { left?: "index" | "middle"; right?: "index" | "middle" };  // el pulgar toca ese dedo: el GLB cierra el contacto con IK
}
```

`encodeClip` guarda `touch` por mano, con un carácter por cuadro (`i` índice, `m` medio, `-` nada), solo si hay algún contacto.
Los clips sin ese campo se leen igual que antes (I8, H2). `wordClip` no lo arrastra: sus dedos vienen de la biblioteca.

Las 18 claves de cara son `browInnerUp`, `browDown_L/R`, `browOuterUp_L/R`, `jawOpen`, `mouthClose`, `mouthFunnel`,
`mouthPucker`, `mouthSmile_L/R`, `mouthStretch_L/R`, `mouthPress_L/R`, `cheekPuff` y `eyeBlink_L/R`. Los pesos salen de
la geometría relativa de los landmarks de cara contra la línea base de la propia plantilla (`faceBaseline`). Llevan
suavizado temporal α = 0,5 y en los GLB se aplican al 60 %. El parpadeo no sale de los datos: lo genera el reproductor
(Simple); no lo hay con movimiento reducido.

## Solver (de landmarks a RigPose)

1. **Escala:** landmarks de plantilla (x·aspecto, y, z·0,25) → espacio del avatar, por el ancho de hombros
   (`lmToAvatar`).
2. **Tronco:** roll ±8° y yaw ±15° del pecho; yaw, pitch y roll de la cabeza.
3. **Brazo:** IK de dos huesos hacia la muñeca objetivo, con el codo hacia abajo y afuera.
   - Cerca de la cara, la muñeca se ancla a la nariz del avatar, escalada por el ancho de orejas (D-I3-09).
   - La z mínima es 0,11 m delante del pecho.
4. **Mano:** marco de la palma desde los puntos 0, 5, 9 y 17.
   - Dedos: flexión y abducción en la base; bisagras con límites en las otras articulaciones.
   - Pulgar: eje de bisagra sacado de los datos.
5. **Letras:** `solveLetter` prueba las dos quiralidades de ASL-HG y elige la de menor error de forma.
6. **Secuencia:** `solveSequence` suaviza los cuaterniones (slerp 0,3). Entre señas, el reproductor interpola con
   `slerpPose`.
   - La línea de tiempo va a 30 cuadros por segundo. Un clip de video lleva su `fps` (`PlayerClip.fps`) y `resampleFps`
     ajusta sus landmarks **antes** del solver para que dure lo mismo que el original (I8, H1; D-I8-06).
7. **Espejo:** `mirrorPose` intercambia los lados y refleja cada cuaternión: (x, −y, −z, w).

## Adaptador GLB (`apps/web/src/components/player/glbAvatar.ts`)

Para cada hueso b del GLB con nombre VRM, la rotación de mundo es:

```
W_b = D_b · C_b⁻¹ · Wr_b
```

- **D_b:** rotación de mundo del contrato (`fk(pose).wq[b]`).
- **Wr_b:** rotación de mundo del GLB en reposo.
- **C_b:** corrección de reposo, solo en las extremidades. Es la base de la dirección del hueso más la normal de la
  palma, tomada `cross(middle − wrist, index − little)`. En el tronco, el cuello y la cabeza, C = identidad: se respeta
  el reposo del GLB.

Luego la rotación local es `inv(W_padre) · W_b`. Las shape keys se buscan por nombre en `morphTargetDictionary`.

## Garantías y límites

- **Determinismo:** la misma plantilla da la misma `RigPose`.
- **Escala de la mano:** las proporciones del avatar (mano 0,095 m sobre 0,40 m de hombros) no son las del firmante
  de la plantilla. Con la mano a escala de plantilla, la ida y vuelta sube de 92 a 143/189 (D-I3-09).
- **Fuera del contrato:** piernas, dirección de la mirada y lengua.
