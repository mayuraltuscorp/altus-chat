import * as React from "react";
import { cn } from "../lib/cn";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-black/5 bg-white shadow-sm dark:border-white/10 dark:bg-surface-dark",
        className
      )}
      {...props}
    />
  );
}
