/**
 * Staff Overview: asset, repair, and return counts, quick links to the other tabs, campus totals, recent
 * registrations, the warranties notice, inspection progress, and the Operations Board at the bottom.
 * Layer: page. Called by app/routes.tsx at /staff/overview.
 * Calls: features/assets/useStaffAssets.ts, features/repairs/useRepairTickets.ts, features/returns/usePendingReturns.ts
 * (the Pending Returns count), features/assets/campusCounts.ts, state/session.tsx,
 * features/analytics/staff/StaffAnalyticsView.tsx (WarrantiesNoticeWidget, InspectionProgressTracker, OperationsBoard).
 * Used by: Staff.
 */
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import { roleToSlug, useSession } from "@web/state/session";
import { usePendingReturns } from "@web/features/returns/usePendingReturns";
import { useStaffAssets } from "@web/features/assets/useStaffAssets";
import { AssetStatusBadge, AssetTagBadge } from "@web/features/assets/assetBadges";
import { countAssetsByCampus } from "@web/features/assets/campusCounts";
import { useRepairTickets } from "@web/features/repairs/useRepairTickets";
import { WarrantiesNoticeWidget, InspectionProgressTracker, OperationsBoard } from "@web/features/analytics/staff/StaffAnalyticsView";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { Separator } from "@web/components/ui/separator";
import { cn } from "@web/components/ui/utils";
import { Package, ChevronRight, Building2 } from "lucide-react";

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
  const recentAssets = [...displayedAssets].slice(-3).reverse();

  const handlePendingReturnsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isTsg) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      navigate(`/${overviewSlug}/loans`);
    }
  };

  const shortcuts = [
    ...(isTsg
      ? [{
          title: "Register Asset",
          description: "Add newly acquired equipment to the inventory",
          cta: "Register Asset",
          path: `/${overviewSlug}/register`,
        }]
      : []),
    {
      title: "Repairs",
      description: "Handle queued repair tickets and component servicing",
      cta: "Manage Repairs",
      path: `/${overviewSlug}/repairs`,
    },
    {
      title: "Inspections",
      description: "Inspect assets and review custodian condition reports",
      cta: "Manage Inspections",
      path: `/${overviewSlug}/inspections`,
    },
    {
      title: "QR Tags",
      description: "Pick assets and print their QR tags",
      cta: "Generate Tags",
      path: `/${overviewSlug}/qrtags`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="pb-4 border-b border-border">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">Overview</h1>
        <p className="text-muted-foreground text-sm">Assets, repairs, and returns at a glance, with quick shortcuts.</p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card">
          <CardContent className="pt-5 pb-5 flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Total assets registered</p>
            <p className="text-3xl font-semibold text-foreground metric-value tabular-nums">
              {displayedAssets.length}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="pt-5 pb-5 flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Open maintenance tickets</p>
            <p className={cn("text-3xl font-semibold metric-value tabular-nums", pendingReceiptCount > 0 ? "text-destructive" : "text-foreground")}>
              {openTickets.length}
            </p>
            {pendingReceiptCount > 0 && (
              <p className="text-xs text-destructive tabular-nums">
                {pendingReceiptCount} waiting for receipt
              </p>
            )}
          </CardContent>
        </Card>

        <Card
          role={isTsg ? "button" : undefined}
          tabIndex={isTsg ? 0 : undefined}
          aria-label={isTsg ? `Pending returns: ${pendingReturns.length}. Open Asset Loans.` : undefined}
          className={cn(
            "bg-card transition-colors duration-150",
            isTsg && "cursor-pointer hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
          )}
          onClick={isTsg ? () => navigate(`/${overviewSlug}/loans`) : undefined}
          onKeyDown={handlePendingReturnsKeyDown}
        >
          <CardContent className="pt-5 pb-5 flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Pending returns</p>
            <p className="text-3xl font-semibold text-foreground metric-value tabular-nums">
              {pendingReturns.length}
            </p>
            {isTsg && (
              <p className="text-xs text-primary font-medium inline-flex items-center gap-1">
                <span>Open Asset Loans</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Shortcuts and Campus Totals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 bg-card gap-0">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-sm font-semibold text-foreground">Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border pt-0">
            {shortcuts.map(item => (
              <div key={item.path} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-3.5 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                </div>
                <Button type="button" size="sm" onClick={() => navigate(item.path)} className="shrink-0">
                  {item.cta}
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card gap-0">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Building2 className="size-4 text-primary shrink-0" aria-hidden="true" />
              <span>Assets by Campus</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-3">
            {campusCounts.map(c => (
              <div key={c.campus} className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{c.label} Campus</span>
                <Badge variant="outline" className="font-mono tabular-nums">
                  {c.count} assets
                </Badge>
              </div>
            ))}
            <Separator className="my-1" />
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">Total registry</span>
              <span className="font-semibold text-foreground tabular-nums">
                {displayedAssets.length} assets
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Asset Registrations */}
      <Card className="bg-card gap-0">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Package className="size-4 text-primary shrink-0" aria-hidden="true" />
            <span>Recent Asset Registrations</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {recentAssets.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No assets logged in the system yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentAssets.map(asset => (
                <div key={asset.id} className="py-3.5 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-foreground truncate">{asset.name}</span>
                      <AssetTagBadge tag={asset.id} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{asset.category}</span>
                      <span>{asset.location || asset.lab || "Unknown location"}</span>
                    </div>
                  </div>
                  <AssetStatusBadge status={asset.status} label={asset.statusLabel} className="shrink-0" />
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
