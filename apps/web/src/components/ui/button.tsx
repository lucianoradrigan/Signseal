import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** al presionar solo se mueve `transform`: los colores cambian de golpe, porque animarlos repinta mientras corre el modelo */
const PRESS = "transition-[transform] duration-(--dur-fast) ease-out motion-safe:active:[transform:scale(.97)]";
export const buttonVariants = cva(
  `inline-flex items-center justify-center gap-2 rounded-xl font-medium ${PRESS} disabled:opacity-50 disabled:pointer-events-none select-none`,
  {
    variants: {
      variant: {
        primary: "bg-brand-900 text-paper hover:bg-brand-950",
        secondary: "bg-brand-100 text-brand-950 hover:bg-brand-200",
        outline: "border-2 border-brand-900 text-brand-900 hover:bg-brand-100",
        ghost: "text-brand-900 hover:bg-brand-100",
        danger: "bg-bad-700 text-white hover:bg-[#9b1e33]",
      },
      size: { md: "min-h-12 px-5 text-base", lg: "min-h-14 px-7 text-lg", icon: "h-12 w-12" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = "button", ...p }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...p} />
));
Button.displayName = "Button";

/** opción elegida dentro de un grupo, o un botón que quedó encendido: no va lleno, para que en cada zona lo lleno sea solo la acción principal */
export const CHOSEN = "bg-active-bg text-active-ink ring-2 ring-inset ring-active-line";
/** grupo de opciones y cada una de sus partes */
export const GROUP = "flex flex-wrap items-center rounded-xl border border-line bg-paper p-1";
export const segment = (on: boolean) => cn("min-h-11 min-w-12 rounded-lg px-2 text-label", on ? CHOSEN : "text-brand-900 hover:bg-brand-100");
