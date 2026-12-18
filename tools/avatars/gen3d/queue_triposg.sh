#!/bin/bash
# I5: cola de TripoSG. Espera a la corrida en curso (pid $1); luego corre cada entrada en GPU (3 semillas) si la GPU no la
# usa nadie más (uso < 10 % en 5 muestras), o en CPU (1 semilla) si sigue ocupada por un proceso ajeno.
cd /home/seven/asl/signseal
G=tools/avatars/gen
PY=/mnt/datos/gen3d/triposg/venv/bin/python
while kill -0 "$1" 2>/dev/null; do sleep 20; done
gpu_free() {
  for i in 1 2 3 4 5; do
    u=$(nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits)
    [ "$u" -ge 10 ] && return 1
    sleep 3
  done
  return 0
}
for job in man_body:$G/input/man/front.png:$G/raw/man/triposg \
           woman_head:$G/input/woman/head_front.png:$G/raw/woman/triposg \
           man_head:$G/input/man/head_front.png:$G/raw/man/triposg \
           woman_body:$G/input/woman/front.png:$G/raw/woman/triposg; do
  name=${job%%:*}
  if gpu_free; then
    seeds=0,1,2; [ "$name" = woman_body ] && seeds=1,2
    echo "$(date +%H:%M) $name GPU seeds=$seeds"
    $PY tools/avatars/gen3d/run_triposg.py --device cuda --seeds $seeds --log $G/logs/triposg.jsonl --job $job
  else
    [ "$name" = woman_body ] && { echo "$(date +%H:%M) woman_body: ya hay s0 (CPU); GPU ocupada, se omiten s1–s2"; continue; }
    # CPU: 30 pasos (no 50), pasada densa 128³ y malla final 256³ (D-I5-10) para que las 3 entradas que faltan quepan en el presupuesto (D-I5-10)
    echo "$(date +%H:%M) $name CPU seed=0 steps=30 (GPU ocupada por un proceso ajeno)"
    CUDA_VISIBLE_DEVICES="" $PY tools/avatars/gen3d/run_triposg.py --device cpu --threads 11 --steps 30 --dense 7 --depth 8 --seeds 0 --log $G/logs/triposg.jsonl --job $job
  fi
done
echo "$(date +%H:%M) cola terminada"
