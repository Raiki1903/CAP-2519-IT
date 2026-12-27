/**
 * Alert box: a bordered message block with a title and description in neutral and semantic styles.
 * Layer: shared (UI primitive, shadcn). Called by feature components and pages across web/. Calls ui/utils.ts.
 * Used by: every role.
 */
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

/** Class names for each alert variant. */
const alertVariants = cva(
  "relative w-full rounded-lg border p-4 text-sm [&>svg~*]:pl-7 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:size-4",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-foreground [&>svg]:text-foreground",
        destructive:
          "border-destructive/30 bg-destructive-subtle text-destructive-subtle-foreground [&>svg]:text-destructive",
        success:
          "border-success/30 bg-success-subtle text-success-subtle-foreground [&>svg]:text-success",
        warning:
          "border-warning/30 bg-warning-subtle text-warning-subtle-foreground [&>svg]:text-warning",
        info:
          "border-info/30 bg-info-subtle text-info-subtle-foreground [&>svg]:text-info",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

/** Alert container. `variant`: default, destructive, success, warning, or info. */
function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

/** Alert heading line. */
function AlertTitle({ className, ...props }: React.ComponentProps<"h5">) {
  return (
    <h5
      data-slot="alert-title"
      className={cn("mb-1 font-medium leading-snug", className)}
      {...props}
    />
  );
}

/** Alert body text. */
function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-sm [&_p]:leading-relaxed", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, alertVariants };
