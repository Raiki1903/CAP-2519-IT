/**
 * Skeleton: a muted placeholder block shown while screen data is loading.
 * Layer: shared (UI primitive). Called by feature components and pages across web/. Calls ui/utils.ts.
 * Used by: every role.
 */
import * as React from "react";

import { cn } from "./utils";

/**
 * Placeholder block sized by its caller via `className`.
 * Uses a transform-only shimmer that stops automatically under prefers-reduced-motion.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted skeleton-shimmer",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
