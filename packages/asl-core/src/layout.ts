/**
 * Formato común [T, 132, 4] (SPEC §1; asl_preproc/layout.py). Puerto exacto.
 * left_hand 0–20 · right_hand 21–41 · pose 0–24 (42–66) · face: labios 40 + cejas 20 + referencias 5 (67–131)
 */
export const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 146, 91, 181, 84, 17, 314, 405, 321, 375,
  78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308];
export const BROWS = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 336, 296, 334, 293, 300, 276, 283, 282, 295, 285];
export const FACE_REF = [1, 152, 10, 234, 454];
export const FACE = [...LIPS, ...BROWS, ...FACE_REF];
export const K = 132;
export const LH = 0, RH = 21, POSE = 42, FACE0 = 67;
export const WRIST = 0, MIDDLE_MCP = 9;
export const L_SHOULDER = POSE + 11, R_SHOULDER = POSE + 12;
export const N_FEATURES = 174;
export const LOCAL0 = K;
/** parte de cada punto: 0 mano izq., 1 mano der., 2 pose, 3 cara */
export const PART_OF: number[] = Array.from({ length: K }, (_, k) => (k < 21 ? 0 : k < 42 ? 1 : k < 67 ? 2 : 3));
export const POSE_PAIRS: [number, number][] = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16],
  [17, 18], [19, 20], [21, 22], [23, 24]];
export const FACE_PAIRS: [number, number][] = [[61, 291], [185, 409], [40, 270], [39, 269], [37, 267], [146, 375],
  [91, 321], [181, 405], [84, 314], [78, 308], [191, 415], [80, 310], [81, 311], [82, 312], [95, 324], [88, 318],
  [178, 402], [87, 317], [70, 300], [63, 293], [105, 334], [66, 296], [107, 336], [55, 285], [65, 295], [52, 282],
  [53, 283], [46, 276], [234, 454]];

function mirrorPerm(): number[] {
  const perm = Array.from({ length: K }, (_, i) => i);
  for (let j = 0; j < 21; j++) { perm[LH + j] = RH + j; perm[RH + j] = LH + j; }
  for (const [a, b] of POSE_PAIRS) { perm[POSE + a] = POSE + b; perm[POSE + b] = POSE + a; }
  const pos = new Map(FACE.map((m, i) => [m, FACE0 + i]));
  for (const [a, b] of FACE_PAIRS) { const pa = pos.get(a)!, pb = pos.get(b)!; perm[pa] = pb; perm[pb] = pa; }
  return perm;
}
/** perm[j] = índice de origen del punto j en la secuencia espejada (involución) */
export const MIRROR_PERM = mirrorPerm();
/** puntos de cara + cabeza de la pose (0–10 → 42–52): se anulan si no hay consentimiento de cara (T3) */
export const FACE_SLOTS = [...Array.from({ length: 11 }, (_, i) => 42 + i), ...Array.from({ length: 65 }, (_, i) => 67 + i)];
