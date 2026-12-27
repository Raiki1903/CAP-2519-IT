/**
 * Badge: a compact label for statuses, counts, and asset tags.
 * Layer: shared (UI primitive, shadcn). Called by feature components and pages across web/. Calls ui/utils.ts and Radix Slot.
 * Used by: every role.
 */
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

/** Class names for each badge variant, for elements that should look like a badge without being one. */
const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 aria-invalid:border-destructive transition-colors duration-150 overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary-hover",
        secondary:
          "border-primary/15 bg-secondary text-secondary-foreground [a&]:hover:bg-secondary-hover",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground [a&]:hover:bg-destructive-hover",
        outline:
          "border-border bg-card text-foreground [a&]:hover:bg-muted [a&]:hover:text-foreground",
        success:
          "border-success/20 bg-success-subtle text-success-subtle-foreground",
        warning:
          "border-warning/20 bg-warning-subtle text-warning-subtle-foreground",
        info:
          "border-info/20 bg-info-subtle text-info-subtle-foreground",
        tag:
          "rounded-sm border-border bg-muted text-foreground font-mono tabular-nums",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

/** Inline label. `variant`: default, secondary, destructive, outline, success, warning, info, tag. `asChild` renders the child element instead of a span. */
function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
