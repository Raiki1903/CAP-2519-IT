/**
 * Asset gallery card: one asset as a picture card in the Staff inventory's gallery view.
 * Layer: feature component. Called by pages/staff/InventoryPage.tsx.
 * Calls: features/assets/AssetImagePlaceholder.tsx and assetBadges.tsx. No API.
 * Used by: Staff inventory.
 */
import type { KeyboardEvent } from "react";
import { AssetImagePlaceholder } from "./AssetImagePlaceholder";
import { AssetStatusBadge, AssetTagBadge, ConditionState } from "./assetBadges";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent } from "@web/components/ui/card";
import { cn } from "@web/components/ui/utils";
import { Pencil, Archive, Trash2 } from "lucide-react";

/**
 * Shows an asset's picture, status, tag, name, custodian, and condition. A retired asset is
 * drawn dashed with its retirement ID and gets no action buttons. Each button stops the
 * click from also opening the asset.
 *
 * @param eq the asset row from the inventory list
 * @param onSelect opens the asset's detail modal
 * @param onDelete, onEdit, onDecommission optional; each shows its button only when given
 */
export function AssetGalleryCard({
  eq,
  onSelect,
  onDelete,
  onEdit,
  onDecommission,
}: {
  eq: any;
  onSelect: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onDecommission?: () => void;
}) {
  const isDisposed = eq.status === "RETIRED";

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`View details for ${eq.name} (${eq.id})`}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className={cn(
        "min-w-0 overflow-hidden p-0 gap-0 transition-colors duration-150 relative cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
        isDisposed
          ? "opacity-90 bg-destructive-subtle/30 border-dashed border-destructive/30 hover:opacity-100"
          : "hover:border-primary/50"
      )}
    >
      <div className="relative">
        <AssetImagePlaceholder category={eq.category} aspectRatio="4/3" imageUrl={eq.image || eq.image_url} />
        <AssetStatusBadge status={eq.status} className="absolute top-3 right-3 shadow-sm" />
        {isDisposed && eq.disposalId && (
          <Badge variant="destructive" className="absolute top-3 left-3 font-mono">
            {eq.disposalId}
          </Badge>
        )}
        {!isDisposed && (onEdit || onDecommission || onDelete) && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
            {onEdit && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Edit ${eq.name}`}
                className="size-8 rounded-md bg-card/95 hover:bg-muted text-foreground border-border shadow-sm"
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                title="Edit Asset"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </Button>
            )}
            {onDecommission && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Retire ${eq.name}`}
                className="size-8 rounded-md bg-card/95 hover:bg-warning-subtle text-warning-subtle-foreground border-border shadow-sm"
                onClick={(e) => { e.stopPropagation(); onDecommission(); }}
                title="Retire Asset"
              >
                <Archive className="size-4" aria-hidden="true" />
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="destructive"
                size="icon"
                aria-label={`Delete ${eq.name}`}
                className="size-8 rounded-md shadow-sm"
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                title="Delete Asset"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>

      <CardContent className="p-4 flex flex-col gap-3 min-w-0">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <AssetTagBadge tag={eq.id} className="max-w-full truncate" />
            {isDisposed && eq.disposalId && (
              <Badge variant="outline" className="font-mono text-destructive-subtle-foreground border-destructive/30 shrink-0">
                {eq.disposalId}
              </Badge>
            )}
          </div>
          <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2 break-words">
            {eq.name}
          </p>
        </div>

        {isDisposed ? (
          <div className="flex items-center justify-between gap-2 text-xs text-destructive-subtle-foreground pt-3 border-t border-destructive/20 tabular-nums">
            <span className="truncate">By {eq.disposalDetails?.decommissionedBy || "AdRIC Director"}</span>
            <span className="font-medium shrink-0">{eq.disposalDetails?.decommissionDate || "Retired"}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-3 border-t border-border min-w-0">
            <span className="truncate">{eq.custodian || "No custodian"}</span>
            <ConditionState value={eq.assetCondition} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
