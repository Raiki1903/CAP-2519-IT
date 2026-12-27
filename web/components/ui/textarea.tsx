/**
 * Textarea: the app's styled multi-line text input.
 * Layer: shared (UI primitive, shadcn). Called by feature components and pages across web/. Calls ui/utils.ts.
 * Used by: every role.
 */
import * as React from "react";

import { cn } from "./utils";

/** Multi-line input. Takes every native textarea prop. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "resize-none border-input placeholder:text-placeholder hover:border-input-hover focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-0 aria-invalid:border-destructive aria-invalid:focus-visible:outline-destructive flex field-sizing-content min-h-20 w-full rounded-lg border bg-input-background px-3 py-2 text-sm text-foreground transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
