/**
 * Lab Head screen: Requests, Lab Inventory, and Analytics, one tab at a time.
 * Layer: page. Called by app/routes.tsx at /lab-head/* (the tab comes from the URL).
 * Calls: api/assets.api.ts, features/assets/AssetDetailModal.tsx, features/assets/assetSearch.ts,
 * features/analytics/labHead/LabHeadAnalyticsView.tsx, features/loans/LabHeadLoanRequests.tsx, state/serverData.tsx.
 * Used by: Lab Head (loan decisions, the lab inventory report).
 */
import { useState, useEffect, useCallback } from "react";
import { useSession } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { AlertCircle, Search, LayoutGrid, Table2, Printer, Download } from "lucide-react";
import { AssetImagePlaceholder } from "@web/features/assets/AssetImagePlaceholder";
import { AssetDetailModal, type AssetDetail } from "@web/features/assets/AssetDetailModal";
import { assetStatusLabel } from "@web/features/assets/assetBadges";
import { ASSET_SEARCH_PLACEHOLDER, matchesAssetSearch } from "@web/features/assets/assetSearch";
import { LabHeadAnalyticsView } from "@web/features/analytics/labHead/LabHeadAnalyticsView";
import { LabHeadLoanRequests } from "@web/features/loans/LabHeadLoanRequests";
import * as assetsApi from "@web/api/assets.api";
import { labMatches } from "@web/features/labs/labMatches";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent } from "@web/components/ui/card";
import { Skeleton } from "@web/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { cn } from "@web/components/ui/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";

/** The average health score of the assets TSG has scored, as "NN", or "None yet" when none has a score. */
function averageHealthScore(list: { healthScore?: number | null }[]): string {
  const scores = list.map(a => a.healthScore).filter((s): s is number => typeof s === "number");
  return scores.length === 0 ? "None yet" : String(Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length));
}

function statusBadgeVariant(status: string): "success" | "info" | "warning" | "destructive" | "outline" {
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
    default:
      return "outline";
  }
}

// Keys are the Prisma enum member names of `asset_inspections.condition` (underscore
// form), not the space-separated strings stored in the database; see the @map values
// in schema.prisma.
const CONDITION_TEXT_CLASS: Record<string, string> = {
  PERFECT: "text-success-subtle-foreground",
  OPERATIONAL: "text-info-subtle-foreground",
  MINOR_DRIFT: "text-warning-subtle-foreground",
  DEGRADED: "text-warning-subtle-foreground",
  CRITICAL_DEFECT: "text-destructive-subtle-foreground",
};

function ConditionLabel({ value }: { value?: string }) {
  const cond = value || "PERFECT";
  return (
    <span className={cn("text-xs font-medium", CONDITION_TEXT_CLASS[cond] ?? "text-muted-foreground")}>
      {cond.replace(/_/g, " ")}
    </span>
  );
}

interface LoanRequest {
  id: string;
  loanId: number;
  assetId: string;
  asset: string;
  borrower: string;
  purpose: string;
  destinationLab?: string;
  requestedOn: string;
  dueDate: string;
  /** The word GET /api/loans sends: "Pending", "Pending release", "Approved" (On Loan), "Return requested", "Returned", or "Declined". */
  status: string;
  location: string;
  lab: string;
}

/**
 * Shows one Lab Head tab, scoped to the Lab Head's own branch.
 * - custody: the branch's loan requests, with approve and decline (a decline asks for the reason).
 * - inventory: the branch's assets, decommissioned assets, repairs, custody trail, and a printable inventory report.
 * - health: the Lab Head analytics view for the branch.
 *
 * @param activeTab "custody", "inventory", or "health"
 */
export function LabHeadDashboard({ activeTab }: { activeTab: string }) {
  const { currentUser } = useSession();
  const { assets, tickets, dbLoans, reloadLoans } = useServerData();
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "gallery">("gallery");
  const [selectedAsset, setSelectedAsset] = useState<AssetDetail | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);

  // Live registry data (via /api/assets).
  // Fetched again whenever a tab opens, so it shows changes made since the shared list
  // last reloaded. The shared list is used until the first answer arrives.
  const [dbAssets, setDbAssets] = useState<any[]>([]);
  const [loadingDbAssets, setLoadingDbAssets] = useState(false);
  const [dbAssetsError, setDbAssetsError] = useState<string | null>(null);

  const fetchDbAssets = useCallback(async () => {
    setLoadingDbAssets(true);
    setDbAssetsError(null);
    try {
      const data = await assetsApi.listAssets();
      if (data.success) {
        setDbAssets(data.assets);
      } else {
        setDbAssetsError(data.error || "Failed to load assets.");
      }
    } catch (err: any) {
      setDbAssetsError(err.message || "Failed to load assets.");
    } finally {
      setLoadingDbAssets(false);
    }
  }, []);

  const displayedAssets = dbAssets.length > 0 ? dbAssets : assets;

  const openAsset = (eq: any): AssetDetail => ({
    id: eq.id,
    name: eq.name,
    serial: eq.serial,
    manufacturer: eq.manufacturer,
    category: eq.category,
    funding: eq.funding,
    project: eq.project,
    procured: eq.procured,
    warranty: eq.warranty,
    location: eq.location,
    currentLocation: eq.currentLocation,
    lab: eq.lab,
    status: eq.status,
    statusLabel: eq.statusLabel,
    condition: eq.condition,
    healthScore: eq.healthScore,
    isOverdue: eq.isOverdue,
    assetCondition: eq.assetCondition,
    custodian: eq.custodian,
    acquisitionValue: eq.acquisitionValue,
    presentValue: eq.presentValue,
    usefulLifeYears: eq.usefulLifeYears,
    image: eq.image || eq.image_url,
    description: eq.description,
  });

  // One load of each list per tab: every tab change mounts this screen again (RootLayout keys the page
  // by its URL). The loaders never change, so this runs once per tab. (issue #92)
  useEffect(() => {
    fetchDbAssets();
    reloadLoans();
  }, [activeTab, fetchDbAssets, reloadLoans]);

  const handlePrintAudit = () => {
    const docElement = document.getElementById("audit-document");
    if (!docElement) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Inventory Report - ${userLab}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&family=Source+Sans+3:wght@400;500;600&display=swap');
            body {
              font-family: 'Source Sans 3', system-ui, sans-serif;
              color: #111814;
              padding: 40px;
              margin: 0;
              background: #ffffff;
            }
            h2, h3 {
              font-family: 'Lexend', system-ui, sans-serif;
            }
            .border { border: 1px solid #dce3df; }
            .border-border { border-color: #dce3df; }
            .border-primary { border-color: #005a36; }
            .rounded-xl { border-radius: 12px; }
            .p-6 { padding: 24px; }
            .bg-white, .bg-card { background-color: #ffffff; }
            .text-black, .text-foreground { color: #111814; }
            .flex { display: flex; }
            .flex-col { flex-direction: column; }
            .gap-6 { gap: 24px; }
            .justify-between { justify-content: space-between; }
            .items-start { align-items: flex-start; }
            .items-end { align-items: flex-end; }
            .border-b-2 { border-bottom-width: 2px; border-bottom-style: solid; }
            .pb-4 { padding-bottom: 16px; }
            .pb-2 { padding-bottom: 8px; }
            .mb-3 { margin-bottom: 12px; }
            .font-semibold { font-weight: 600; }
            .font-medium { font-weight: 500; }
            .text-primary { color: #005a36; }
            .text-muted-foreground { color: #4b5751; }
            .text-destructive { color: #dc2626; }
            .text-right { text-align: right; }
            .text-xs { font-size: 12px; }
            .text-sm { font-size: 14px; }
            .text-lg { font-size: 18px; }
            .text-xl { font-size: 20px; }
            .tabular-nums { font-variant-numeric: tabular-nums; }
            .grid { display: grid; }
            .grid-cols-1 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
            .gap-3 { gap: 12px; }
            .bg-secondary\\/50 { background-color: rgba(236, 253, 245, 0.5); }
            .p-4 { padding: 16px; }
            .text-center { text-align: center; }
            .mt-1 { margin-top: 4px; }
            .border-b { border-bottom: 1px solid #dce3df; }
            .overflow-x-auto { overflow-x: auto; }
            .min-w-full { width: 100%; }
            .max-w-48 { max-width: 192px; }
            .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            th, td {
              padding: 8px 12px;
              text-align: left;
              border-bottom: 1px solid #eef1ef;
            }
            th {
              font-weight: 600;
              color: #4b5751;
            }
            .font-mono { font-family: monospace; }
            .border-t { border-top: 1px solid #dce3df; }
            .pt-6 { padding-top: 24px; }

            @media print {
              body {
                padding: 0;
              }
              .border, .border-border {
                border-color: #000000 !important;
              }
              th, td {
                border-bottom-color: #000000 !important;
              }
              .border-primary {
                border-color: #000000 !important;
              }
              .bg-secondary\\/50 {
                background-color: transparent !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
            }
          </style>
        </head>
        <body>
          ${docElement.innerHTML}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                window.close();
              }, 300);
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // The lab this account heads; the Lab Head view is only given to an account that heads one.
  const userLab = currentUser?.headOf?.code ?? "";

  // Scopes records to the lab this account heads, using the shared labMatches helper. (F-31)
  // TODO(M-02): scoping to the Lab Head's lab happens only here, in the browser; the server sends every lab's rows. Batch 3 adds the lab's own request list.
  const matchesBranch = (lab: string | undefined | null) => {
    return labMatches(currentUser?.headOf?.code, lab);
  };

  const branchInventory = displayedAssets.filter(a => matchesBranch(a.lab) && a.status !== "RETIRED");
  const decommissionedAssets = displayedAssets.filter(a => matchesBranch(a.lab) && a.status === "RETIRED");

  // A cancelled request is gone: nothing is left to decide or hand over, so it is not listed.
  const branchLoanRequests: LoanRequest[] = dbLoans.filter(l => matchesBranch(l.lab) && l.status !== "Cancelled");

  const branchAssetIds = new Set(displayedAssets.filter(a => matchesBranch(a.lab)).map(a => a.id));
  const branchRepairs = tickets.filter(t => branchAssetIds.has(t.asset.tag));

  // ── Custody ───────────────────────────────────────────────────────────────
  if (activeTab === "custody") {
    return <LabHeadLoanRequests userLab={userLab} />;
  }

  // ── Analytics ───────────────────────────────────────────────────
  if (activeTab === "health") {
    return <LabHeadAnalyticsView lab={userLab} />;
  }

  // Lab Inventory
  const filtered = branchInventory.filter(eq => matchesAssetSearch(eq, search));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground">Lab Inventory: {userLab}</h1>
          <p className="text-muted-foreground text-sm">Only your lab's assets are shown.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setShowAuditModal(true)}>
            <Download className="size-4" aria-hidden="true" />
            Inventory Report
          </Button>
          <div className="flex rounded-lg overflow-hidden border border-border">
            <Button variant={viewMode === "gallery" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("gallery")} className="rounded-none">
              <LayoutGrid className="size-4" aria-hidden="true" />
              Gallery
            </Button>
            <Button variant={viewMode === "table" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("table")} className="rounded-none">
              <Table2 className="size-4" aria-hidden="true" />
              Table
            </Button>
          </div>
        </div>
      </div>

      {!loadingDbAssets && dbAssetsError && (
        <Alert variant="warning">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription>{dbAssetsError} Showing the last list loaded.</AlertDescription>
        </Alert>
      )}

      <div className="relative">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" aria-hidden="true" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={ASSET_SEARCH_PLACEHOLDER}
          aria-label="Search lab assets"
          className="pl-9"
        />
      </div>

      {loadingDbAssets && displayedAssets.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <Card key={n} className="overflow-hidden p-0 gap-0 min-w-0">
              <Skeleton className="w-full aspect-[4/3] rounded-none" />
              <CardContent className="p-4 flex flex-col gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="text-center p-8 text-sm text-muted-foreground">
          No lab assets match your search.
        </Card>
      ) : viewMode === "gallery" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(eq => (
            <button
              key={eq.id}
              type="button"
              onClick={() => setSelectedAsset(openAsset(eq))}
              className="text-left min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
            >
              <Card className={cn("overflow-hidden p-0 gap-0 h-full transition-colors duration-150", eq.status === "RETIRED" ? "opacity-60 grayscale bg-muted/20 border-dashed border-muted-foreground/30 shadow-none hover:opacity-75" : "hover:border-primary/40")}>
                <div className="relative">
                  <AssetImagePlaceholder category={eq.category} aspectRatio="4/3" imageUrl={eq.image || (eq as any).image_url} />
                  <Badge variant={statusBadgeVariant(eq.status)} className="absolute top-2 right-2">
                    {assetStatusLabel(eq.status)}
                  </Badge>
                </div>
                <CardContent className="p-4 flex flex-col gap-2">
                  <Badge variant="tag">{eq.id}</Badge>
                  <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2">{eq.name}</p>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{eq.custodian || "None"}</span>
                    <ConditionLabel value={eq.assetCondition} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{eq.category}</span>
                    <span>{eq.location}</span>
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {["", "Asset ID", "Name", "Category", "Availability", "Custodian", "Location", "Condition", "Funding"].map(h => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(eq => (
                <TableRow
                  key={eq.id}
                  tabIndex={0}
                  role="button"
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedAsset(openAsset(eq));
                    }
                  }}
                  className={cn("cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]", eq.status === "RETIRED" ? "opacity-50 grayscale bg-muted/10 hover:bg-muted/20" : "")}
                  onClick={() => setSelectedAsset(openAsset(eq))}
                >
                  <TableCell><div className="w-10 h-7 rounded overflow-hidden"><AssetImagePlaceholder category={eq.category} aspectRatio="4/3" imageUrl={eq.image || (eq as any).image_url} /></div></TableCell>
                  <TableCell><Badge variant="tag">{eq.id}</Badge></TableCell>
                  <TableCell className="font-semibold text-foreground">{eq.name}</TableCell>
                  <TableCell className="text-muted-foreground">{eq.category}</TableCell>
                  <TableCell><Badge variant={statusBadgeVariant(eq.status)}>{assetStatusLabel(eq.status)}</Badge></TableCell>
                  <TableCell className="text-muted-foreground">{eq.custodian || "None"}</TableCell>
                  <TableCell className="text-muted-foreground">{eq.currentLocation || eq.location}</TableCell>
                  <TableCell><ConditionLabel value={eq.assetCondition} /></TableCell>
                  <TableCell><Badge variant="info">{eq.funding}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <AssetDetailModal asset={selectedAsset} onClose={() => setSelectedAsset(null)} />

      {/* Inventory Report Dialog */}
      <Dialog open={showAuditModal} onOpenChange={setShowAuditModal}>
        <DialogContent className="max-w-none sm:max-w-[98vw] w-[98vw] max-h-[96vh] h-[95vh] flex flex-col p-6 gap-4 overflow-hidden print:max-h-none print:p-0">
          <DialogHeader className="print:hidden shrink-0">
            <DialogTitle>Lab Inventory Report</DialogTitle>
            <DialogDescription>Preview and print the inventory report for {userLab}.</DialogDescription>
          </DialogHeader>

          {/* Inventory Report Content */}
          <div id="audit-document" className="flex-1 overflow-y-auto border border-border rounded-xl p-6 bg-card text-foreground font-sans leading-relaxed flex flex-col gap-6">
            {/* Header */}
            <div className="flex justify-between items-start border-b-2 border-primary pb-4">
              <div>
                <h2 className="text-xl font-semibold text-primary font-sans">DLSU AdRIC Research Laboratory</h2>
                <p className="text-xs text-muted-foreground mt-1 font-sans">De La Salle University, {userLab}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-primary font-sans">Inventory Report</p>
                <p className="text-xs text-muted-foreground mt-1 font-sans tabular-nums">Date generated: {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
                <p className="text-xs text-muted-foreground font-medium font-sans">Generated by: {currentUser ? `${currentUser.firstName} ${currentUser.lastName}, ` : ""}Lab Head</p>
              </div>
            </div>

            {/* Summary Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-secondary/50 p-4 border border-border rounded-xl print:grid-cols-3">
              {[
                { label: "Assets in service", val: branchInventory.length },
                { label: "Repair tickets", val: branchRepairs.length },
                { label: "Average health score", val: averageHealthScore(branchInventory) },
              ].map(({ label, val }) => (
                <div key={label} className="text-center">
                  <p className="text-lg font-semibold tabular-nums text-foreground font-sans">{val}</p>
                  <p className="text-xs text-muted-foreground font-medium mt-1 font-sans">{label}</p>
                </div>
              ))}
            </div>

            {/* Section 1: Active Asset Inventory */}
            <div>
              <h3 className="text-sm font-semibold text-primary border-b border-border pb-2 mb-3 font-sans">I. Assets</h3>
              <div className="overflow-x-auto">
                <Table className="min-w-full text-xs">
                  <TableHeader>
                    <TableRow>
                      {["Asset ID", "Name", "Serial number", "Manufacturer", "Category", "Funding", "Condition", "Current location", "Availability", "Custodian"].map(h => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {branchInventory.map(a => (
                      <TableRow key={a.id}>
                        <TableCell className="font-semibold font-mono tabular-nums text-primary">{a.id}</TableCell>
                        <TableCell className="font-semibold">{a.name}</TableCell>
                        <TableCell className="font-mono tabular-nums">{a.serial}</TableCell>
                        <TableCell>{a.manufacturer}</TableCell>
                        <TableCell>{a.category}</TableCell>
                        <TableCell>{a.funding}</TableCell>
                        <TableCell className="font-medium">{(a.assetCondition || "PERFECT").replace(/_/g, " ")}</TableCell>
                        <TableCell>{a.currentLocation || a.location}</TableCell>
                        <TableCell>{assetStatusLabel(a.status)}</TableCell>
                        <TableCell className="font-medium text-foreground">{a.custodian || "None"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Section 2: Loans */}
            <div>
              <h3 className="text-sm font-semibold text-primary border-b border-border pb-2 mb-3 font-sans">II. Loans</h3>
              <div className="overflow-x-auto">
                <Table className="min-w-full text-xs">
                  <TableHeader>
                    <TableRow>
                      {["Request ID", "Type", "Asset name", "From custodian", "To custodian", "Destination lab", "Date", "Status"].map(h => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      // The loans in one chronological trail, same as the live Requests tab. The list
                      // comes from the database and is already scoped to this Lab Head's branch.
                      const custodyTrail = [
                        ...branchLoanRequests.map(l => ({
                          id: l.id,
                          type: "Loan",
                          asset: l.asset,
                          assetId: l.assetId,
                          from: "Asset Pool",
                          to: l.borrower,
                          destinationLab: l.destinationLab,
                          date: l.requestedOn,
                          status: l.status,
                        })),
                      ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

                      if (custodyTrail.length === 0) {
                        return (
                          <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-4 font-sans">No loans for {userLab}.</TableCell></TableRow>
                        );
                      }

                      return custodyTrail.map(entry => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-semibold font-mono tabular-nums text-primary">{entry.id}</TableCell>
                          <TableCell>{entry.type}</TableCell>
                          <TableCell className="font-semibold">{entry.asset} ({entry.assetId})</TableCell>
                          <TableCell>{entry.from}</TableCell>
                          <TableCell>{entry.to}</TableCell>
                          <TableCell>{entry.destinationLab || "-"}</TableCell>
                          <TableCell className="tabular-nums">{entry.date}</TableCell>
                          <TableCell className="font-medium">{entry.status}</TableCell>
                        </TableRow>
                      ));
                    })()}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Section 3: Repair & Maintenance Operations History */}
            <div>
              <h3 className="text-sm font-semibold text-primary border-b border-border pb-2 mb-3 font-sans">III. Repairs</h3>
              <div className="overflow-x-auto">
                <Table className="min-w-full text-xs">
                  <TableHeader>
                    <TableRow>
                      {["Ticket ID", "Asset ID", "Asset name", "Issue description", "Reported at", "Issue type", "Status"].map(h => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {branchRepairs.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-4 font-sans">No repair tickets for {userLab}.</TableCell></TableRow>
                    ) : (
                      branchRepairs.map(r => (
                        <TableRow key={r.maintenanceId}>
                          <TableCell className="font-semibold font-mono tabular-nums text-primary">MNT-{r.maintenanceId}</TableCell>
                          <TableCell className="font-mono tabular-nums">{r.asset.tag}</TableCell>
                          <TableCell className="font-semibold">{r.asset.name}</TableCell>
                          <TableCell className="max-w-48 truncate" title={r.issueDescription}>"{r.issueDescription}"</TableCell>
                          <TableCell className="tabular-nums">{new Date(r.reportedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                          <TableCell className="font-medium">{r.issueType?.name ?? r.typeLabel}</TableCell>
                          <TableCell className="font-medium">{r.statusLabel}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Section 4: Retired Assets Archive */}
            <div>
              <h3 className="text-sm font-semibold text-primary border-b border-border pb-2 mb-3 font-sans">IV. Retired Assets</h3>
              <div className="overflow-x-auto">
                <Table className="min-w-full text-xs">
                  <TableHeader>
                    <TableRow>
                      {["Asset ID", "Retirement ID", "Asset name", "Retirement date", "Last custodian", "Reason", "Pathway", "Retired by"].map(h => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {decommissionedAssets.length === 0 ? (
                      <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-4 font-sans">No retired assets for {userLab}.</TableCell></TableRow>
                    ) : (
                      decommissionedAssets.map(a => (
                        <TableRow key={a.id}>
                          <TableCell className="font-semibold font-mono tabular-nums text-destructive">{a.id}</TableCell>
                          <TableCell className="font-semibold font-mono tabular-nums text-primary">{a.disposalId || a.id.replace("EQ", "RET")}</TableCell>
                          <TableCell className="font-semibold">{a.name}</TableCell>
                          <TableCell className="tabular-nums">{a.disposalDetails?.decommissionDate || "-"}</TableCell>
                          <TableCell>{a.disposalDetails?.lastCustodian || "-"}</TableCell>
                          <TableCell className="max-w-48 truncate" title={a.disposalDetails?.breakdownReasons}>
                            {a.disposalDetails?.breakdownReasons ? `"${a.disposalDetails.breakdownReasons}"` : "-"}
                          </TableCell>
                          <TableCell>{a.disposalDetails?.disposalPathway || "-"}</TableCell>
                          <TableCell className="font-medium text-foreground">{a.disposalDetails?.decommissionedBy || "-"}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          <DialogFooter className="print:hidden shrink-0 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setShowAuditModal(false)}>Close</Button>
            <Button onClick={handlePrintAudit}>
              <Printer className="size-4" aria-hidden="true" />
              Print Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}