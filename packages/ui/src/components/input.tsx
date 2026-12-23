import * as React from "react";
import { cn } from "../lib/cn";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-current/40 focus-visible:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-white/10",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
