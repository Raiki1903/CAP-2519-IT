/**
 * Asset badge styles: semantic variants for an asset's status and condition, the status's display name,
 * and reusable status, tag, and condition badge components.
 * Layer: feature component. Called by features/assets/AssetGalleryCard.tsx, AssetDetailModal.tsx, EditAssetDialog.tsx,
 * pages/staff/InventoryPage.tsx, and, for assetStatusLabel, the Lab Head, Custodian, and Director pages.
 * Calls: components/ui/badge.tsx, @shared/enums/assetStatus, @shared/enums/assetCondition.
 * Used by: Staff inventory and asset editing; every screen that shows an asset's availability.
 */
import { Badge } from "@web/components/ui/badge";
import { ASSET_CONDITION_LABELS, type AssetCondition } from "@shared/enums/assetCondition";
import { ASSET_STATUS_LABELS, type AssetStatus } from "@shared/enums/assetStatus";

/** Badge variant names supported by the shared Badge primitive for asset statuses and conditions. */
export type SemanticBadgeVariant = "success" | "warning" | "info" | "destructive" | "secondary" | "outline";

/** Semantic Badge variant per asset status, keyed by the stored value ("AVAILABLE", "ON_LOAN", ...). */
export function assetStatusVariant(status: string | undefined | null): SemanticBadgeVariant {
  switch (status) {
    case "AVAILABLE":
      return "success";
    case "ON_LOAN":
      return "info";
    case "MAINTENANCE":
    case "PENDING_RETIREMENT":
      return "warning";
    case "RETIRED":
      return "destructive";
    case "MISSING":
    default:
      return "outline";
  }
}

/** Semantic Badge variant per asset condition enum name. */
export function conditionBadgeVariant(condition: string | undefined | null): SemanticBadgeVariant {
  switch (condition) {
    case "PERFECT":
      return "success";
    case "OPERATIONAL":
      return "info";
    case "MINOR_DRIFT":
    case "DEGRADED":
      return "warning";
    case "CRITICAL_DEFECT":
      return "destructive";
    default:
      return "secondary";
  }
}

/** Badge classes per asset status, kept for callers that pass classes directly to Badge. */
export const statusBadgeClass: Record<string, string> = {
  AVAILABLE: "bg-success-subtle text-success-subtle-foreground border-success/20",
  ON_LOAN: "bg-info-subtle text-info-subtle-foreground border-info/20",
  MAINTENANCE: "bg-warning-subtle text-warning-subtle-foreground border-warning/20",
  PENDING_RETIREMENT: "bg-warning-subtle text-warning-subtle-foreground border-warning/20",
  RETIRED: "bg-destructive-subtle text-destructive-subtle-foreground border-destructive/20",
  MISSING: "bg-muted text-muted-foreground border-border",
};

/**
 * The text a screen shows for an asset's status: its label from @shared (the server also sends it as statusLabel).
 * Screen text only: comparisons keep the stored value ("AVAILABLE").
 *
 * @param status the stored status as the server sent it
 * @returns the label, or the value unchanged when it is not one of the six
 */
export function assetStatusLabel(status: string | undefined | null): string {
  if (!status) return "";
  return ASSET_STATUS_LABELS[status as AssetStatus] ?? status;
}

/**
 * Semantic status badge for an asset's availability.
 *
 * @param status the stored asset status (for example "AVAILABLE")
 * @param label optional override text; defaults to assetStatusLabel(status)
 * @param className optional layout classes
 */
export function AssetStatusBadge({
  status,
  label,
  className,
}: {
  status: string | undefined | null;
  label?: string;
  className?: string;
}) {
  return (
    <Badge variant={assetStatusVariant(status)} className={className}>
      {label || assetStatusLabel(status)}
    </Badge>
  );
}

/**
 * Monospace tabular badge for an asset's property tag (for example "CITe4D-0004").
 *
 * @param tag the asset's human-facing tag
 * @param className optional layout classes
 */
export function AssetTagBadge({
  tag,
  className,
}: {
  tag: string;
  className?: string;
}) {
  return (
    <Badge variant="tag" className={className}>
      {tag}
    </Badge>
  );
}

// Keys are the Prisma enum member names of `asset_inspections.condition` (underscore
// form), not the space-separated strings stored in the database; see the @map values
// in schema.prisma.

/** Text colour per condition using semantic tokens. */
export const CONDITION_TEXT_CLASS: Record<string, string> = {
  PERFECT: "text-success-subtle-foreground",
  OPERATIONAL: "text-info-subtle-foreground",
  MINOR_DRIFT: "text-warning-subtle-foreground",
  DEGRADED: "text-warning-subtle-foreground",
  CRITICAL_DEFECT: "text-destructive-subtle-foreground",
};

/** Fill colour per condition using semantic tokens. */
export const CONDITION_DOT_CLASS: Record<string, string> = {
  PERFECT: "bg-success",
  OPERATIONAL: "bg-info",
  MINOR_DRIFT: "bg-warning",
  DEGRADED: "bg-warning",
  CRITICAL_DEFECT: "bg-destructive",
};

/** Selected-button colours per condition, for condition pickers. */
export const CONDITION_PILL_CLASS: Record<string, string> = {
  PERFECT: "border-success bg-success-subtle text-success-subtle-foreground",
  OPERATIONAL: "border-info bg-info-subtle text-info-subtle-foreground",
  MINOR_DRIFT: "border-warning bg-warning-subtle text-warning-subtle-foreground",
  DEGRADED: "border-warning bg-warning-subtle text-warning-subtle-foreground",
  CRITICAL_DEFECT: "border-destructive bg-destructive-subtle text-destructive-subtle-foreground",
};

/**
 * Semantic condition badge for tables and cards.
 *
 * @param value a condition enum name such as "MINOR_DRIFT"; treated as "PERFECT" when empty
 */
export function ConditionState({ value }: { value?: string }) {
  const cond = value || "PERFECT";
  const label = ASSET_CONDITION_LABELS[cond as AssetCondition] ?? cond.replace(/_/g, " ");
  return (
    <Badge variant={conditionBadgeVariant(cond)}>
      {label}
    </Badge>
  );
}
