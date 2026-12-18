# Clips de origen de las 10 palabras (I4, F3)

Fuentes permitidas: **solo asl-signs (Google, CC BY 4.0) y PopSign ASL v1.0 (CC BY 4.0)**, porque las animaciones se publican. Nunca ASL Citizen, WLASL, Épée ni datos no distribuibles, ni siquiera para elegir. Solo el split **train** (las reservas de prueba no se tocan).

Método (`tools/avatars/select_word_clips.py`): candidatos con `keep`, 15–90 frames, los 30 de mejor `quality_score` → DTW de la trayectoria de las dos muñecas (pose, relativa a los hombros) → orden por centralidad (medoide primero) → el primero que **M2 reconoce en top-1**. En las 10 palabras fue el propio medoide. PopSign tenía candidatos para pocas señas y ninguno quedó entre los 30 de mejor calidad, así que los 10 clips son de asl-signs.

| Pedida | Seña usada | sign_id | sample_id | Dataset / licencia | signer | Calidad | Frames | Centralidad DTW | M2 (origen) |
|---|---|---|---|---|---|---|---|---|---|
| hello | hello | `ASLLEX:D_02_055` | `asl_signs:3775973300` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:26734` | 1.00 | 24 | 1 | top-1 |
| thank you | thank you | `ASLLEX:H_02_053` | `asl_signs:2260139756` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:16069` | 0.95 | 20 | 1 | top-1 |
| please | please | `ASLLEX:B_02_007` | `asl_signs:1342120105` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:2044` | 1.00 | 26 | 1 | top-1 |
| yes | yes | `ASLLEX:G_03_074` | `asl_signs:1872050114` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:28656` | 1.00 | 22 | 1 | top-1 |
| no | no | `ASLLEX:C_03_041` | `asl_signs:2320312741` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:26734` | 1.00 | 26 | 1 | top-1 |
| mom | mother | `ASLLEX:B_02_008` | `asl_signs:1537737859` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:53618` | 1.00 | 16 | 1 | top-1 |
| dad | father | `ASLLEX:B_01_077` | `asl_signs:2203575924` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:2044` | 1.00 | 17 | 1 | top-1 |
| love | happy | `ASLLEX:C_03_078` | `asl_signs:1219255398` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:37779` | 1.00 | 22 | 1 | top-1 |
| eat | eat | `ASLLEX:B_02_002` | `asl_signs:145765525` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:22343` | 1.00 | 22 | 1 | top-1 |
| drink | drink | `ASLLEX:B_02_012` | `asl_signs:1949288388` | Google asl-signs (Kaggle GISLR) — CC BY 4.0 | `asl_signs:26734` | 1.00 | 20 | 1 | top-1 |

Sustituciones (D-I4-08): mom → MOTHER, dad → FATHER (no hay MOM/DAD entre las 205); **love → HAPPY** (LOVE no está entre las 205 ni M2 la conoce). Atribución para la publicación: “Google — Isolated Sign Language Recognition (asl-signs), CC BY 4.0”.
