/**
 * Asset Inventory: every asset, in gallery or table view, with search, filters, sorting, and the in-service and disposed sub-tabs.
 * Layer: page. Called by app/routes.tsx at /staff/inventory (with edit, decommission, and delete), and read-only at
 * /adric-director/inventory and /it-admin/inventory.
 * Calls: features/assets (useStaffAssets, assetSearch, AssetGalleryCard, AssetDetailModal, EditAssetDialog, DeleteAssetDialog), features/disposals/DisposalFormDialog.tsx,
 * features/lookups/useLookups.ts (the funding filter), state/serverData.tsx syncFromDb(), state/session.tsx.
 * Used by: Staff asset editing (TSG and the Secretary), deletion and disposal requests (TSG only); the AdRIC Director's and the
 * IT Admin's view of the inventory.
 */
import { useState, type KeyboardEvent } from "react";
import { useServerData } from "@web/state/serverData";
import { useSession } from "@web/state/session";
import { useStaffAssets } from "@web/features/assets/useStaffAssets";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { AssetGalleryCard } from "@web/features/assets/AssetGalleryCard";
import { AssetImagePlaceholder } from "@web/features/assets/AssetImagePlaceholder";
import { AssetDetailModal, type AssetDetail } from "@web/features/assets/AssetDetailModal";
import { EditAssetDialog } from "@web/features/assets/EditAssetDialog";
import { DeleteAssetDialog } from "@web/features/assets/DeleteAssetDialog";
import { AssetStatusBadge, AssetTagBadge, ConditionState } from "@web/features/assets/assetBadges";
import { ASSET_SEARCH_PLACEHOLDER, matchesAssetSearch } from "@web/features/assets/assetSearch";
import { DisposalFormDialog } from "@web/features/disposals/DisposalFormDialog";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Badge } from "@web/components/ui/badge";
import { Card } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { cn } from "@web/components/ui/utils";
import { Search, LayoutGrid, Table2, Pencil, Archive, Trash2, ArrowUp, ArrowDown } from "lucide-react";

const SELECT_CLASS = "flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

/**
 * Lists the assets and opens the edit, decommission, and delete dialogs for an active one.
 * Each dialog saves through its own feature component; this page reloads its list afterwards.
 *
 * @param readOnly when true (the AdRIC Director's and the IT Admin's page), the Edit, Decommission, and Delete buttons, the table's
 *   Action column, and the three dialogs are left out. Search, filters, sorting, views, and the detail modal stay.
 *   The Secretary, who shares the Staff view, keeps Edit only: Decommission and Delete are TSG's (the server refuses them for the Secretary).
 */
export function InventoryPage({ readOnly = false }: { readOnly?: boolean }) {
  const { syncFromDb } = useServerData();
  const { lookups } = useFormLookups();
  const { displayedAssets, fetchDbAssets } = useStaffAssets();
  const { currentUser } = useSession();
  // Decommission and Delete are TSG steps; the Secretary edits master data only.
  const tsgSteps = !readOnly && currentUser?.staffUnit === "TSG";

  const [search, setSearch] = useState("");
  const [filterFunding, setFilterFunding] = useState("All");
  const [filterLoc, setFilterLoc] = useState("All");
  const [viewMode, setViewMode] = useState<"table" | "gallery">("gallery");
  const [selectedAsset, setSelectedAsset] = useState<AssetDetail | null>(null);
  const [sortBy, setSortBy] = useState<"name" | "category" | "procured">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [editingAsset, setEditingAsset] = useState<any | null>(null);
  const [assetToDelete, setAssetToDelete] = useState<string | null>(null);
  const [disposalAsset, setDisposalAsset] = useState<any | null>(null);
  const [inventorySubTab, setInventorySubTab] = useState<"active" | "disposed">("active");

  const openAsset = (eq: any): AssetDetail => ({
    id: eq.id, name: eq.name, serial: eq.serial, manufacturer: eq.manufacturer,
    category: eq.category, funding: eq.funding, project: eq.project, procured: eq.procured,
    warranty: eq.warranty, location: eq.location, currentLocation: eq.currentLocation, lab: eq.lab,
    status: eq.status, statusLabel: eq.statusLabel, condition: eq.condition, healthScore: eq.healthScore, isOverdue: eq.isOverdue,
    assetCondition: eq.assetCondition, custodian: eq.custodian,
    acquisitionValue: eq.acquisitionValue, presentValue: eq.presentValue, usefulLifeYears: eq.usefulLifeYears,
    description: eq.description || eq.remarks || "",
    image: eq.image || eq.image_url,
    disposalId: eq.disposalId,
    disposalDetails: eq.disposalDetails
  });

  const inServiceCount = displayedAssets.filter(a => a.status !== "RETIRED").length;
  const retiredCount = displayedAssets.filter(a => a.status === "RETIRED").length;

  const filtered = displayedAssets.filter(eq => {
    const matchSearch = matchesAssetSearch(eq, search);
    const matchFunding = filterFunding === "All" || eq.funding === filterFunding;
    const matchLoc = filterLoc === "All" || eq.location === filterLoc;

    // Decommissioned subtab filtering
    const matchSubTab = inventorySubTab === "disposed"
      ? eq.status === "RETIRED"
      : eq.status !== "RETIRED";

    return matchSearch && matchFunding && matchLoc && matchSubTab;
  });

  const handleRowKeyDown = (eq: any) => (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelectedAsset(openAsset(eq));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">Asset Inventory</h1>
          <p className="text-muted-foreground text-sm tabular-nums">
            {inServiceCount} assets in service across campuses
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg overflow-hidden border border-border bg-card p-1 gap-1" role="group" aria-label="View mode">
            <Button
              type="button"
              variant={viewMode === "gallery" ? "default" : "ghost"}
              size="sm"
              aria-pressed={viewMode === "gallery"}
              onClick={() => setViewMode("gallery")}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
              Gallery
            </Button>
            <Button
              type="button"
              variant={viewMode === "table" ? "default" : "ghost"}
              size="sm"
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
            >
              <Table2 className="size-4" aria-hidden="true" />
              Table
            </Button>
          </div>
        </div>
      </div>

      {/* Sub-tab selection bar */}
      <div className="flex border-b border-border gap-6" role="tablist" aria-label="Asset lifecycle filter">
        <button
          type="button"
          role="tab"
          aria-selected={inventorySubTab === "active"}
          onClick={() => setInventorySubTab("active")}
          className={cn(
            "pb-2.5 text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer tabular-nums focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
            inventorySubTab === "active"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          In Service ({inServiceCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={inventorySubTab === "disposed"}
          onClick={() => setInventorySubTab("disposed")}
          className={cn(
            "pb-2.5 text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer tabular-nums focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
            inventorySubTab === "disposed"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Retired ({retiredCount})
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4 pointer-events-none" aria-hidden="true" />
          <Input
            className="pl-9"
            aria-label="Search assets"
            placeholder={ASSET_SEARCH_PLACEHOLDER}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by funding source"
          value={filterFunding}
          onChange={e => setFilterFunding(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="All">All Funding Sources</option>
          {(lookups?.fundingSources ?? []).map(f => <option key={f.fundingSourceId} value={f.name}>{f.name}</option>)}
        </select>
        <select
          aria-label="Filter by campus"
          value={filterLoc}
          onChange={e => setFilterLoc(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="All">All Campuses</option>
          <option value="Manila">Manila</option>
          <option value="Laguna">Laguna</option>
        </select>
        <select
          aria-label="Sort assets by"
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          className={SELECT_CLASS}
        >
          <option value="name">Sort by Name</option>
          <option value="category">Sort by Category</option>
          <option value="procured">Sort by Procurement Date</option>
        </select>
        <Button
          type="button"
          variant="outline"
          aria-label={`Sort order: ${sortOrder === "asc" ? "Ascending" : "Descending"}`}
          onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
          className="h-9"
        >
          {sortOrder === "asc" ? (
            <>
              <ArrowUp className="size-4" aria-hidden="true" /> Ascending
            </>
          ) : (
            <>
              <ArrowDown className="size-4" aria-hidden="true" /> Descending
            </>
          )}
        </Button>
      </div>

      {(() => {
        const sortedAssets = [...filtered].sort((a, b) => {
          let comp = 0;
          if (sortBy === "category") {
            comp = (a.category || "").localeCompare(b.category || "");
          } else if (sortBy === "procured") {
            const dateA = a.procured ? new Date(a.procured).getTime() : 0;
            const dateB = b.procured ? new Date(b.procured).getTime() : 0;
            comp = dateA - dateB;
          } else {
            comp = (a.name || "").localeCompare(b.name || "");
          }
          return sortOrder === "asc" ? comp : -comp;
        });

        return sortedAssets.length === 0 ? (
          <Card className="text-center py-10 text-sm text-muted-foreground">
            No assets matched your active filters.
          </Card>
        ) : viewMode === "gallery" ? (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {sortedAssets.map(eq => (
              <AssetGalleryCard
                key={eq.id}
                eq={eq}
                onSelect={() => setSelectedAsset(openAsset(eq))}
                onDelete={tsgSteps && inventorySubTab === "active" ? () => setAssetToDelete(eq.id) : undefined}
                onEdit={!readOnly && inventorySubTab === "active" ? () => setEditingAsset(eq) : undefined}
                onDecommission={tsgSteps && inventorySubTab === "active" ? () => setDisposalAsset(eq) : undefined}
              />
            ))}
          </div>
        ) : (
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {["", "Asset tag", "Name", "Category", "Availability", "Custodian", "Location", "Condition", "Funding", ...(readOnly ? [] : ["Actions"])].map((h, i) => (
                    <TableHead key={h || `col-${i}`}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedAssets.map(eq => (
                  <TableRow
                    key={eq.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${eq.name} (${eq.id})`}
                    className={cn(
                      "cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]",
                      eq.status === "RETIRED" && "opacity-70 bg-muted/20"
                    )}
                    onClick={() => setSelectedAsset(openAsset(eq))}
                    onKeyDown={handleRowKeyDown(eq)}
                  >
                    <TableCell>
                      <div className="w-10 rounded overflow-hidden border border-border">
                        <AssetImagePlaceholder category={eq.category} aspectRatio="4/3" imageUrl={eq.image || eq.image_url} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <AssetTagBadge tag={eq.id} />
                    </TableCell>
                    <TableCell className="text-sm font-medium text-foreground">{eq.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{eq.category}</TableCell>
                    <TableCell>
                      <AssetStatusBadge status={eq.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{eq.custodian || "None"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{eq.currentLocation || eq.location}</TableCell>
                    <TableCell>
                      <ConditionState value={eq.assetCondition} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{eq.funding || "None"}</Badge>
                    </TableCell>
                    {!readOnly && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {inventorySubTab === "active" ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${eq.name}`}
                              className="size-8 text-muted-foreground hover:text-foreground"
                              onClick={() => setEditingAsset(eq)}
                              title="Edit Asset"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </Button>
                            {tsgSteps && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Retire ${eq.name}`}
                                  className="size-8 text-warning-subtle-foreground hover:bg-warning-subtle"
                                  onClick={() => setDisposalAsset(eq)}
                                  title="Retire Asset"
                                >
                                  <Archive className="size-4" aria-hidden="true" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${eq.name}`}
                                  className="size-8 text-destructive hover:bg-destructive-subtle"
                                  onClick={() => setAssetToDelete(eq.id)}
                                  title="Delete Asset"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                              </>
                            )}
                          </div>
                        ) : (
                          <Badge variant="destructive">Retired</Badge>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        );
      })()}

      <AssetDetailModal asset={selectedAsset} onClose={() => setSelectedAsset(null)} />

      {/* Edit Asset Dialog */}
      {!readOnly && editingAsset && (
        <EditAssetDialog
          key={editingAsset.id}
          asset={editingAsset}
          onClose={() => setEditingAsset(null)}
          onSave={() => {
            syncFromDb();
            fetchDbAssets();
          }}
        />
      )}

      {/* Disposal Form Dialog */}
      {tsgSteps && disposalAsset && (
        <DisposalFormDialog
          key={disposalAsset.id}
          asset={disposalAsset}
          onClose={() => setDisposalAsset(null)}
          onSubmitted={() => fetchDbAssets()}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {tsgSteps && <DeleteAssetDialog assetToDelete={assetToDelete} onClose={() => setAssetToDelete(null)} onDeleted={fetchDbAssets} />}
    </div>
  );
}
