/**
 * Staff Overview: asset, repair, and return counts, quick links to the other tabs, campus totals, recent
 * registrations, the warranties notice, inspection progress, and the Operations Board at the bottom.
 * Layer: page. Called by app/routes.tsx at /staff/overview.
 * Calls: features/assets/useStaffAssets.ts, features/repairs/useRepairTickets.ts, features/returns/usePendingReturns.ts
 * (the Pending Returns count), features/assets/campusCounts.ts, state/session.tsx,
 * features/analytics/staff/StaffAnalyticsView.tsx (WarrantiesNoticeWidget, InspectionProgressTracker, OperationsBoard).
 * Used by: Staff.
 */
import { useNavigate } from "react-router";
import { roleToSlug, useSession } from "@web/state/session";
import { usePendingReturns } from "@web/features/returns/usePendingReturns";
import { useStaffAssets } from "@web/features/assets/useStaffAssets";
import { countAssetsByCampus } from "@web/features/assets/campusCounts";
import { useRepairTickets } from "@web/features/repairs/useRepairTickets";
import { WarrantiesNoticeWidget, InspectionProgressTracker, OperationsBoard } from "@web/features/analytics/staff/StaffAnalyticsView";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { Separator } from "@web/components/ui/separator";
import { cn } from "@web/components/ui/utils";
import { Package, ChevronRight, Wrench, ArrowLeftRight, Building2 } from "lucide-react";

/** The Staff landing tab. Reads only; every action is a link to another tab. Takes no props. */
export function OverviewPage() {
  const navigate = useNavigate();
  const { currentUser } = useSession();
  // Only TSG registers and receives returns; the Secretary sees the same Overview without those links.
  const isTsg = currentUser?.staffUnit === "TSG";
  // The count is only the loans whose borrower asked to return; walk-ins on the Pending Returns page are not counted.
  const { requested: pendingReturns } = usePendingReturns();
  const { displayedAssets } = useStaffAssets();
  const { openTickets, pendingReceiptCount } = useRepairTickets();

  const overviewSlug = roleToSlug.Staff;

  // Assets in service per campus, from each asset's home lab: the same count as the Director Overview.
  const campusCounts = countAssetsByCampus(displayedAssets.filter(a => a.status !== "RETIRED"));
  const CAMPUS_BADGE_CLASSES = [
    "bg-emerald-50 text-emerald-700 border-emerald-200",
    "bg-blue-50 text-blue-700 border-blue-200",
    "bg-sky-50 text-sky-700 border-sky-200",
  ];

  const recentAssets = [...displayedAssets].slice(-3).reverse();

  return (
    <div className="space-y-6">
      <div className="pb-1 border-b border-border/80">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">Overview</h1>
        <p className="text-muted-foreground text-sm">Assets, repairs, and returns at a glance, with quick shortcuts.</p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card">
          <CardContent className="pt-5 pb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Assets Registered</p>
              <p className="text-3xl font-semibold text-foreground font-mono metric-value mt-1">{displayedAssets.length}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-secondary text-primary flex items-center justify-center flex-shrink-0">
              <Package size={18} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="pt-5 pb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Open Maintenance Tickets</p>
              <p className={cn("text-3xl font-semibold font-mono metric-value mt-1", pendingReceiptCount > 0 ? "text-destructive" : "text-foreground")}>
                {openTickets.length}
              </p>
            </div>
            <div className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
              pendingReceiptCount > 0 ? "bg-red-50 text-destructive" : "bg-muted text-muted-foreground"
            )}>
              <Wrench size={18} />
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "bg-card transition-colors duration-150",
            isTsg && "cursor-pointer hover:border-primary/50"
          )}
          onClick={isTsg ? () => navigate(`/${overviewSlug}/loans`) : undefined}
        >
          <CardContent className="pt-5 pb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pending Returns</p>
              <p className="text-3xl font-semibold text-foreground font-mono metric-value mt-1">{pendingReturns.length}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
              <ArrowLeftRight size={18} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Shortcuts and Campus Totals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isTsg && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/40 border border-border rounded-lg">
                <div>
                  <p className="text-sm font-semibold text-foreground">Register Asset</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Add newly acquired equipment to the inventory</p>
                </div>
                <Button size="sm" onClick={() => navigate(`/${overviewSlug}/register`)} className="gap-1">
                  Intake Wizard <ChevronRight size={14} />
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/40 border border-border rounded-lg">
              <div>
                <p className="text-sm font-semibold text-foreground">Repairs</p>
                <p className="text-xs text-muted-foreground mt-0.5">Handle queued repair tickets and component servicing</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/${overviewSlug}/repairs`)} className="gap-1">
                Manage Repairs <ChevronRight size={14} />
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/40 border border-border rounded-lg">
              <div>
                <p className="text-sm font-semibold text-foreground">Inspections</p>
                <p className="text-xs text-muted-foreground mt-0.5">Inspect assets and review custodian condition reports</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/${overviewSlug}/inspections`)} className="gap-1">
                Manage Inspections <ChevronRight size={14} />
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/40 border border-border rounded-lg">
              <div>
                <p className="text-sm font-semibold text-foreground">QR Tags</p>
                <p className="text-xs text-muted-foreground mt-0.5">Pick assets and print their QR tags</p>
              </div>
              <Button size="sm" onClick={() => navigate(`/${overviewSlug}/qrtags`)} className="gap-1">
                Generate Tags <ChevronRight size={14} />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Building2 size={15} className="text-primary" /> Assets by Campus
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {campusCounts.map((c, i) => (
              <div key={c.campus} className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">{c.label} Campus</span>
                <Badge variant="outline" className={cn("font-mono font-semibold tabular-nums", CAMPUS_BADGE_CLASSES[i])}>
                  {c.count} assets
                </Badge>
              </div>
            ))}
            <Separator />
            <div className="p-3 bg-muted/40 rounded-lg border border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Campus Registry</p>
              <p className="text-sm font-semibold text-foreground mt-1 tabular-nums">{displayedAssets.length} Hardware Assets Logged</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Asset Registrations */}
      <Card className="bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" /> Recent Asset Registrations
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentAssets.length === 0 ? (
            <div className="p-5 text-center text-sm text-muted-foreground bg-muted/30 rounded-lg border border-dashed border-border">
              No assets logged in system.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {recentAssets.map(asset => (
                <div key={asset.id} className="p-3 bg-muted/30 border border-border rounded-lg flex items-center justify-between text-xs gap-2.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-foreground block truncate">
                      {asset.name} <span className="font-mono text-primary text-xs">({asset.id})</span>
                    </span>
                    <span className="text-xs text-muted-foreground block truncate mt-0.5">
                      {asset.category} · {asset.location || asset.lab || "Unknown location"}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
                    {asset.statusLabel || asset.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <WarrantiesNoticeWidget />
        <InspectionProgressTracker />
      </div>

      <OperationsBoard />
    </div>
  );
}
