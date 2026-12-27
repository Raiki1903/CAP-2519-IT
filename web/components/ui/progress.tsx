/**
 * Progress bar: a horizontal bar filled to a percentage. Not built on Radix, unlike most files here.
 * Layer: shared (UI primitive). Called by feature components and pages across web/. Calls ui/utils.ts.
 * Used by: every role.
 */
import * as React from "react";

import { cn } from "./utils";

/** Props for the Progress bar primitive. */
export interface ProgressProps extends React.ComponentProps<"div"> {
  value?: number;
}

/** Bar filled to `value` percent (0 to 100, default 0). */
function Progress({ className, value = 0, ...props }: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, value || 0));

  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className="size-full flex-1 bg-primary transition-transform duration-300 ease-out"
        style={{ transform: `translateX(-${100 - clamped}%)` }}
      />
    </div>
  );
}

export { Progress };
