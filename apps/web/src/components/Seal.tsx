import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * La foca de SignSeal (*seal*), con las mismas formas que `public/favicon.svg`: saluda (inicio y bienvenida), celebra (resumen de sesión) y
 * espera (listas vacías, página no encontrada). Es un adorno: oculta a los lectores de pantalla. Nunca va sobre la cámara, durante un intento ni
 * junto al avatar, y su aleta no hace señas de ASL ni enseña letras.
 */
export type SealPose = "wave" | "celebrate" | "wait";
const FIN = "M43 58c4-6 5-14 3.500-22-.9-5-2.300-9-3.300-13-.8-3.300 3.200-4.600 4.500-1.500-.5-3.900 4.200-4.700 5.100-.9.400-3.500 4.800-3.300 5.200.3C59 32 60 46 54 60z";
const DARK = "#24124f", LILAC = "#c9b6ff";

export function Seal({ pose, className }: { pose: SealPose; className?: string }) {
  const clip = useId(), wait = pose === "wait", party = pose === "celebrate";
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={cn("h-24 w-24 shrink-0", className)} data-testid="seal" data-pose={pose}>
      <clipPath id={clip}><rect width="64" height="64" rx="15" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <path fill="#3d1d86" d="M0 0h64v64H0z" />
        {party && <path fill="#ffc93d" d="M31 4l1.300 2.700 2.700 1.300-2.700 1.300L31 12l-1.300-2.700L27 8l2.700-1.300zM12 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM51 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" />}
        {/* celebra: el cuerpo al centro y las dos aletas arriba */}
        <g transform={party ? "translate(32 60) scale(.84) translate(-24.500 -58)" : undefined}>
          {party && <path fill={LILAC} d={FIN} transform="translate(49 0) scale(-1 1)" />}
          <path fill={LILAC} d={FIN} transform={wait ? "translate(1 17)" : undefined} />
          <path fill="#fff" d="M4 60V36c0-14 8.500-23 20.500-23S45 22 45 36v24z" />
          {party ? (
            <path fill="none" stroke={DARK} strokeWidth="2.600" strokeLinecap="round" d="M11.500 34.500c1-3.600 7-3.600 8 0M29.500 34.500c1-3.600 7-3.600 8 0" />
          ) : (
            <>
              <ellipse cx="15.500" cy="33" rx="4" ry="4.800" fill={DARK} /><ellipse cx="33.500" cy="33" rx="4" ry="4.800" fill={DARK} />
              {/* espera: mira hacia arriba y al lado */}
              <circle cx={wait ? 17.4 : 16.9} cy={wait ? 30.6 : 31.2} r={wait ? 1.9 : 1.5} fill="#fff" /><circle cx={wait ? 35.4 : 34.9} cy={wait ? 30.6 : 31.2} r={wait ? 1.9 : 1.5} fill="#fff" />
            </>
          )}
          <path fill="#ddd2f7" d="M24.500 40c4-1.800 12-1 12 4.800 0 4-3.600 5.900-6.900 5.900-2.300 0-4.200-.9-5.100-2.300-.9 1.400-2.800 2.300-5.100 2.300-3.300 0-6.900-1.900-6.900-5.900 0-5.800 8-6.600 12-4.800z" />
          <path fill={DARK} d="M19.300 39.600c0-2.100 2.400-2.800 5.200-2.800s5.200.7 5.200 2.800c0 2.600-3.100 4.600-5.200 4.600s-5.200-2-5.200-4.600z" />
        </g>
        {wait && <g fill={LILAC}><circle cx="50" cy="12" r="2" /><circle cx="55.500" cy="12" r="2" /><circle cx="44.500" cy="12" r="2" /></g>}
        <path fill="#7c4ee6" d="M0 56c5.300-3.500 10.700-3.500 16 0s10.700 3.500 16 0 10.700-3.500 16 0 10.700 3.500 16 0v8H0z" />
      </g>
    </svg>
  );
}
