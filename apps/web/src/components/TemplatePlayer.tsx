/**
 * Reproduce la plantilla de referencia (landmarks [T,132,4], float16) como esqueleto 2D: manos y brazos; la cara no se
 * dibuja (solo una silueta de cabeza). Etiqueta obligatoria: "reference not yet validated by a Deaf signer".
 */
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { HAND_BONES } from "@signseal/asl-core";
import { decodeF16 } from "@/lib/signs";
import { reducedMotion } from "@/lib/device";
import { Badge } from "./ui/card";

const ARM: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];

export function TemplatePlayer({ url, fps = 30, mirrored, gloss }: { url: string; fps?: number; mirrored: boolean; gloss: string }) {
  const { t } = useTranslation();
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0, alive = true;
    (async () => {
      const r = await fetch(url);
      if (!r.ok || !alive) return;
      const d = decodeF16(await r.arrayBuffer());
      const T = d.length / (132 * 4);
      const ctx = cv.current!.getContext("2d")!;
      const W = cv.current!.width, H = cv.current!.height;
      const P = (t: number, k: number): [number, number] | null => {
        const o = (t * 132 + k) * 4, x = d[o], y = d[o + 1];
        if (x !== x) return null;
        return [(mirrored ? 1 - x : x) * W, y * H];
      };
      const draw = (t: number) => {
        ctx.clearRect(0, 0, W, H);
        ctx.lineCap = "round";
        const head = P(t, 42), ls = P(t, 42 + 11), rs = P(t, 42 + 12);
        if (head && ls && rs) {
          const r = Math.hypot(ls[0] - rs[0], ls[1] - rs[1]) * 0.28;
          ctx.strokeStyle = "#9aa5a4"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(head[0], head[1], r, r * 1.25, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.strokeStyle = "#1d6a6b"; ctx.lineWidth = 5;
        for (const [a, b] of ARM) { const p = P(t, 42 + a), q = P(t, 42 + b); if (p && q) { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); } }
        for (const [h, col] of [[0, "#b45309"], [21, "#0f3d3e"]] as const) {
          ctx.strokeStyle = col; ctx.lineWidth = 3;
          for (const [a, b] of HAND_BONES) { const p = P(t, h + a), q = P(t, h + b); if (p && q) { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); } }
        }
      };
      if (reducedMotion()) { draw(Math.floor(T / 2)); return; }
      const t0 = performance.now();
      const loop = (now: number) => { draw(Math.floor(((now - t0) / 1000) * fps) % T); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [url, fps, mirrored]);
  return (
    <figure className="space-y-2">
      <canvas ref={cv} width={480} height={360} className="w-full rounded-2xl bg-white ring-1 ring-black/5" role="img"
        aria-label={`${t("practice.reference")}: ${gloss}`} />
      <figcaption><Badge tone="amber">{t("practice.referenceNote")}</Badge></figcaption>
    </figure>
  );
}
