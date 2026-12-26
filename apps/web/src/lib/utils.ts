import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
/** los tamaños y la sombra de styles/app.css: sin declararlos, `text-label` se tomaría por un color y borraría a `text-muted` */
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["target", "target-cam", "word", "word-cam", "title", "heading", "body", "state", "label"], shadow: ["float"] } } });
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const MB = (bytes: number) => (bytes / 1e6).toFixed(1);
