import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none select-none",
  {
    variants: {
      variant: {
        primary: "bg-teal-900 text-paper hover:bg-teal-950",
        secondary: "bg-teal-100 text-teal-950 hover:bg-[#c7e2df]",
        outline: "border-2 border-teal-900 text-teal-900 hover:bg-teal-100",
        ghost: "text-teal-900 hover:bg-teal-100",
        danger: "bg-rose-700 text-white hover:bg-[#9b1e33]",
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
