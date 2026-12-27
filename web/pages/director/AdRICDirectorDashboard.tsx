/**
 * Director screen: Overview, Analytics, Retirement/Disposal Approvals, and the Inventory Report, one tab at a time.
 * Layer: page. Called by app/routes.tsx at /adric-director/* (the tab comes from the URL).
 * Calls: features/disposals/DisposalDecisionControls.tsx (api/retirements.api.ts decideRetirement()), features/lookups/useLookups.ts (the labs and their campus),
 * features/assets/campusCounts.ts, features/assets/assetSearch.ts (the search placeholder), features/analytics/director/DirectorAnalyticsView.tsx, state/serverData.tsx.
 * Used by: AdRIC Director (disposal decisions, inventory reports).
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import DirectorAnalyticsView from "@web/features/analytics/director/DirectorAnalyticsView";
import { useSession } from "@web/state/session";
import { useServerData, type Asset } from "@web/state/serverData";
import { assetStatusLabel } from "@web/features/assets/assetBadges";
import { countAssetsByCampus } from "@web/features/assets/campusCounts";
import { ASSET_SEARCH_PLACEHOLDER } from "@web/features/assets/assetSearch";
import { filterInventoryReport, PERSONAL_FUNDING } from "@web/features/reports/inventoryReport";
import { buildAssetHistory } from "@web/features/reports/assetHistoryReport";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { DisposalDecisionControls } from "@web/features/disposals/DisposalDecisionControls";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { Button } from "@web/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { Badge } from "@web/components/ui/badge";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";
import { Skeleton } from "@web/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { cn } from "@web/components/ui/utils";
import {
  ClipboardCheck,
  MapPin,
  CheckCircle2,
  XCircle,
  Search,
  Download,
  Printer,
  Wrench,
  Tag
} from "lucide-react";

interface AdRICDirectorDashboardProps {
  activeTab: "overview" | "analytics" | "clearance-disposal" | "reports";
}

// The page title is the sidebar's name for the tab. Analytics shows its own title.
const TAB_TITLES: Record<AdRICDirectorDashboardProps["activeTab"], string> = {
  overview: "Overview",
  analytics: "Analytics",
  "clearance-disposal": "Retirement/Disposal Approvals",
  reports: "Inventory Report",
};

const CONDITION_SCORE_MAP: Record<string, number> = {
  "Perfect (Brand New / 100%)": 100,
  "Operational (Standard Wear / 90%)": 90,
  "Minor Drift (Functional / 78%)": 78,
  "Degraded Performance (Needs Service / 60%)": 60,
  "Critical Defect (Non-Functional / 35%)": 35,
  "PERFECT": 100,
  "BRAND_NEW": 100,
  "Brand New": 100,
  "OPERATIONAL": 90,
  "Operational": 90,
  "MINOR_DRIFT": 78,
  "Functional": 78,
  "DEGRADED": 60,
  "DEGRADED_PERFORMANCE": 60,
  "Degraded": 60,
  "CRITICAL_DEFECT": 35,
  "CRITICAL": 35,
  "Critical": 35
};

/**
 * Turns an asset's condition into a 0 to 100 score for the health figures.
 * Accepts a numeric score, a database enum name (PERFECT, CRITICAL_DEFECT), or a display
 * label, because the asset lists this page reads do not agree on the field or its form.
 * Only this file calls it.
 *
 * @param asset an asset from any of the page's lists
 * @returns the score; 100 when the asset has no condition recorded
 */
export function getLatestRecordConditionScore(asset: any): number {
  if (asset.condition !== undefined && typeof asset.condition === "number" && asset.condition > 0 && asset.condition !== 100) {
    return asset.condition;
  }
  const condStr = String(asset.assetCondition || asset.asset_condition || asset.descriptiveCondition || asset.condition || "");
  if (!condStr || condStr === "undefined") return 100; // Default when TSG never inspected the asset
  if (CONDITION_SCORE_MAP[condStr] !== undefined) {
    return CONDITION_SCORE_MAP[condStr];
  }
  if (condStr.includes("35") || condStr.includes("CRITICAL")) return 35;
  if (condStr.includes("60") || condStr.includes("DEGRADED")) return 60;
  if (condStr.includes("78") || condStr.includes("MINOR")) return 78;
  if (condStr.includes("90") || condStr.includes("OPERATIONAL")) return 90;
  if (condStr.includes("100") || condStr.includes("PERFECT") || condStr.includes("BRAND")) return 100;

  return 100; // Default if unlogged/no entry
}

/**
 * Shows one Director tab.
 * - overview: campus distribution (three campuses) and the status of every lab, with skeletons until the lists load.
 * - analytics: the Director analytics view.
 * - clearance-disposal: the pending disposal queue, approved or denied (with a reason) through DisposalDecisionControls.
 * - reports: the inventory report, with a per-asset history and CSV export.
 * Shows the shared asset list and the shared disposal list. Each time a tab opens it reloads the shared lists once
 * (refreshSharedLists), so the bell and the analytics show other people's changes.
 *
 * @param activeTab "overview", "analytics", "clearance-disposal", or "reports"
 */
export function AdRICDirectorDashboard({ activeTab }: AdRICDirectorDashboardProps) {
  const navigate = useNavigate();
  const { currentUser } = useSession();
  const {
    assets,
    tickets = [],
    retirements = [],
    isDbLoading: isGlobalDbLoading,
    syncFromDb,
    refreshSharedLists
  } = useServerData();

  const isDashboardLoading = isGlobalDbLoading;
  const { lookups, failed: lookupsFailed } = useFormLookups();
  // The Labs table needs the lab list as well as the assets.
  const labsLoading = isDashboardLoading || (!lookups && !lookupsFailed);

  const exportLifecycleCSV = (asset: any) => {
    if (!asset) return;

    const history = buildAssetHistory(asset, tickets);
    const { details, repairLogs, inspectionReports, retirementDetails } = history;

    let csvContent = `Asset History Report\n`;
    csvContent += `Generated On,"${new Date().toLocaleString()}"\n\n`;

    csvContent += `CORE METADATA\n`;
    csvContent += `Asset ID,"${details.assetId}"\n`;
    csvContent += `Asset Name,"${details.assetName.replace(/"/g, '""')}"\n`;
    csvContent += `Serial Number,"${details.serialNumber}"\n`;
    csvContent += `Manufacturer,"${details.manufacturer.replace(/"/g, '""')}"\n`;
    csvContent += `Funding Source,"${details.fundingSource.replace(/"/g, '""')}"\n`;
    csvContent += `Acquisition Date,"${details.acquisitionDate}"\n`;
    csvContent += `Purchase Valuation,"${details.purchaseValuation}"\n`;
    csvContent += `ITS Property Tag,"${details.itsPropertyTag}"\n`;
    csvContent += `TSG Property Tag,"${details.tsgPropertyTag}"\n`;
    csvContent += `Availability,"${details.availability}"\n`;

    csvContent += `\nREPAIR & MAINTENANCE LOGS\n`;
    csvContent += `Repair ID,Issue Type,Status,Description,Reported By,Reported At\n`;
    if (repairLogs.length > 0) {
      repairLogs.forEach(r => {
        csvContent += `"${r.repairId}","${r.issueType}","${r.status}","${r.description.replace(/"/g, '""')}","${r.reportedBy}","${r.reportedAt}"\n`;
      });
    } else {
      csvContent += `No technical repair logs registered.\n`;
    }

    csvContent += `\nROUTINE INSPECTION REPORTS\n`;
    csvContent += `Report ID,Inspector,Date Logged,Condition / Status,Remarks\n`;
    if (inspectionReports.length > 0) {
      inspectionReports.forEach(rpt => {
        csvContent += `"${rpt.reportId}","${rpt.inspector.replace(/"/g, '""')}","${rpt.dateLogged}","${rpt.conditionStatus}","${rpt.remarks.replace(/"/g, '""')}"\n`;
      });
    } else {
      csvContent += `No physical routine inspections logged.\n`;
    }

    if (retirementDetails) {
      csvContent += `\nRETIREMENT DETAILS\n`;
      csvContent += `Retirement ID,${retirementDetails.retirementId}\n`;
      csvContent += `Retirement Date,${retirementDetails.retirementDate}\n`;
      csvContent += `Retired By,"${retirementDetails.retiredBy}"\n`;
      csvContent += `Pathway,"${retirementDetails.pathway}"\n`;
      csvContent += `Breakdown Reasons,"${retirementDetails.breakdownReasons}"\n`;
    }

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Asset_Lifecycle_${asset.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // One load per tab: every tab change mounts this screen again (RootLayout keys the page by its URL).
  // The shared reload is skipped when one started moments ago, as at login. (issue #92)
  useEffect(() => {
    refreshSharedLists();
  }, [activeTab]);

  // The retirements waiting for a decision. The Director never requests one, so each of them is theirs to decide.
  const pendingDisposals = retirements.filter(r => r.status === "PENDING");

  const [searchQuery, setSearchQuery] = useState("");
  const [fundingFilter, setFundingFilter] = useState("ALL");
  const [dateFilterStart, setDateFilterStart] = useState("");
  const [dateFilterEnd, setDateFilterEnd] = useState("");
  const [selectedAssetForAudit, setSelectedAssetForAudit] = useState<Asset | null>(null);

  // Custom states for interactive features
  // TODO(F-37): unused, left from a clearance holds screen that no longer exists. Holds are an open team decision.
  const [selectedHoldAffiliate, setSelectedHoldAffiliate] = useState<any | null>(null);
  const [overrideNotes, setOverrideNotes] = useState("");

  // The shared asset list. Typed loosely because the server sends fields the Asset type does not declare (H-13).
  const activeAssetList: any[] = assets;
  const activeAssets = activeAssetList.filter(a => a.status !== "RETIRED");
  const degradingAssets = activeAssets.filter(a => getLatestRecordConditionScore(a) <= 60);
  const maintenanceCount = activeAssets.filter(a => a.status === "MAINTENANCE" || a.status === "In Repair").length;

  const totalValuation = activeAssetList.reduce((sum, a) => {
    const val = Number(a.cost || a.acquisition_value || a.acquisitionValue || 0);
    return sum + val;
  }, 0);
  // presentValue is worked out on the server (shared/constants/usefulLife.ts); null for an asset with no
  // acquisition value or procurement date, so it adds nothing here.
  const totalPresentValue = activeAssetList.reduce((sum, a) => sum + Number(a.presentValue ?? 0), 0);

  // 1. Overview Tab render
  const renderOverview = () => {
    const campusCounts = countAssetsByCampus(activeAssetList.filter(a => a.status !== "RETIRED"));
    const campusTotal = activeAssets.length;
    const CAMPUS_BAR_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];
    const inServiceCount =
      activeAssetList.filter(a => a.status !== "RETIRED" && a.status !== "DISPOSED").length || activeAssetList.length;

    return (
      <div className="flex flex-col gap-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <Card className="p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Total Value</p>
              {isDashboardLoading ? (
                <Skeleton className="h-7 w-32 mt-1" />
              ) : (
                <h3 className="text-xl font-semibold text-foreground font-mono tabular-nums metric-value">
                  {`PHP ${totalValuation.toLocaleString()}`}
                </h3>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Total Present Value</p>
              {isDashboardLoading ? (
                <Skeleton className="h-7 w-36 mt-1" />
              ) : (
                <h3 className="text-xl font-semibold text-foreground font-mono tabular-nums metric-value">
                  {`PHP ${totalPresentValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </h3>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Assets in Service</p>
              {isDashboardLoading ? (
                <Skeleton className="h-7 w-24 mt-1" />
              ) : (
                <h3 className="text-xl font-semibold text-foreground font-mono tabular-nums metric-value">
                  {inServiceCount.toLocaleString()} {inServiceCount === 1 ? "asset" : "assets"}
                </h3>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Maintenance and Degraded</p>
              {isDashboardLoading ? (
                <Skeleton className="h-7 w-36 mt-1" />
              ) : (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 font-mono tabular-nums">
                  <span className="text-xl font-semibold text-warning metric-value">{maintenanceCount}</span>
                  <span className="text-xs text-muted-foreground">in maintenance</span>
                  <span className="text-xl font-semibold text-destructive metric-value">{degradingAssets.length}</span>
                  <span className="text-xs text-muted-foreground">degraded</span>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-medium text-muted-foreground">Pending Approvals</p>
              <h3 className="text-xl font-semibold text-foreground font-mono tabular-nums metric-value">
                {pendingDisposals.length} {pendingDisposals.length === 1 ? "retirement" : "retirements"}
              </h3>
            </div>
          </Card>
        </div>

        {/* Resource Distribution & Lab Health Index */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Campus Distribution */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-foreground">Campus Distribution</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {isDashboardLoading ? (
                <div className="flex flex-col gap-4 py-1" aria-busy="true" aria-label="Loading campus distribution">
                  {campusCounts.map(c => (
                    <div key={c.campus} className="flex flex-col gap-2">
                      <div className="flex justify-between items-center">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-4 w-16" />
                      </div>
                      <Skeleton className="h-2.5 w-full rounded-full" />
                    </div>
                  ))}
                </div>
              ) : (
                campusCounts.map((c, i) => {
                  const percent = campusTotal ? Math.round((c.count / campusTotal) * 100) : 0;
                  const barColor = CAMPUS_BAR_COLORS[i % CAMPUS_BAR_COLORS.length];
                  return (
                    <div key={c.campus} className="flex flex-col gap-2">
                      <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-foreground">
                          <MapPin className="size-4" style={{ color: barColor }} aria-hidden="true" />
                          <span>{c.label} Campus</span>
                        </div>
                        <span className="font-semibold text-foreground font-mono tabular-nums">
                          {c.count} ({percent}%)
                        </span>
                      </div>
                      <div
                        className="w-full bg-muted h-2.5 rounded-full overflow-hidden"
                        role="progressbar"
                        aria-label={`${c.label} Campus share`}
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full w-full origin-left rounded-full transition-transform duration-300 ease-out"
                          style={{
                            transform: `scaleX(${percent / 100})`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Health and utilization of every laboratory */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-foreground">Labs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs font-semibold">Lab</TableHead>
                      <TableHead className="text-xs font-semibold">Campus</TableHead>
                      <TableHead className="text-xs font-semibold text-center">Assets</TableHead>
                      <TableHead className="text-xs font-semibold text-center">Health Index</TableHead>
                      <TableHead className="text-xs font-semibold text-center">Utilization</TableHead>
                      <TableHead className="text-xs font-semibold text-right">Condition</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {labsLoading ? (
                      Array.from({ length: 5 }, (_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={6}>
                            <Skeleton className="h-4 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : lookupsFailed ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-xs font-medium text-destructive">
                          Could not load the labs. Reload the page.
                        </TableCell>
                      </TableRow>
                    ) : (lookups?.labs ?? []).map(lab => {
                      const labAssets = activeAssets.filter(a => a.homeLab?.centerId === lab.centerId);
                      const assetCount = labAssets.length;
                      let avgConditionStr = "0%";
                      let utilRateStr = "0%";
                      let avgConditionNum = 100;

                      if (assetCount > 0) {
                        const totalScore = labAssets.reduce((s, a) => s + getLatestRecordConditionScore(a), 0);
                        avgConditionNum = Math.round(totalScore / assetCount);
                        avgConditionStr = `${avgConditionNum}%`;

                        // Utilization is the share of the lab's assets that are On Loan now.
                        const utilized = labAssets.filter(a => a.status === "ON_LOAN").length;
                        utilRateStr = `${Math.round((utilized / assetCount) * 100)}%`;
                      } else {
                        avgConditionStr = "N/A";
                        utilRateStr = "0%";
                      }

                      let statusBadge = <Badge variant="success">Good</Badge>;
                      if (assetCount === 0) {
                        statusBadge = <Badge variant="outline" className="text-muted-foreground">No assets</Badge>;
                      } else if (avgConditionNum <= 60) {
                        statusBadge = <Badge variant="destructive">Critical</Badge>;
                      } else if (avgConditionNum <= 78) {
                        statusBadge = <Badge variant="warning">Attention</Badge>;
                      }

                      return (
                        <TableRow key={lab.centerId}>
                          <TableCell className="font-semibold text-foreground text-xs">{lab.code}</TableCell>
                          <TableCell className="text-muted-foreground text-xs">{lab.campusLabel}</TableCell>
                          <TableCell className="text-center font-medium text-xs text-foreground font-mono tabular-nums">{assetCount}</TableCell>
                          <TableCell className="text-center text-xs font-mono tabular-nums">
                            <span
                              className={cn(
                                assetCount === 0
                                  ? "text-muted-foreground"
                                  : avgConditionNum <= 60
                                    ? "text-destructive font-semibold"
                                    : avgConditionNum <= 78
                                      ? "text-warning font-medium"
                                      : "text-primary font-semibold"
                              )}
                            >
                              {avgConditionStr}
                            </span>
                          </TableCell>
                          <TableCell className="text-center text-xs font-mono tabular-nums text-muted-foreground">{utilRateStr}</TableCell>
                          <TableCell className="text-right">{statusBadge}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  const renderAnalytics = () => {
    return <DirectorAnalyticsView />;
  };

  // 3. Retirement/Disposal Approvals render
  const renderClearanceDisposal = () => {
    return (
      <div className="flex flex-col gap-6 max-w-4xl mx-auto">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Retirement Requests</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-xs text-muted-foreground">
              TSG asked to retire these assets. Each one needs your approval or decline.
            </p>

            {isGlobalDbLoading && pendingDisposals.length === 0 && (
              <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading retirement requests">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg" />
              </div>
            )}

            {pendingDisposals.length > 0 && (
              <div className="divide-y divide-border border-t border-border">
                {pendingDisposals.map(req => (
                  <div key={req.retirementId} className="py-4 first:pt-4 last:pb-1 flex flex-col gap-3">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-semibold text-foreground">
                          <span className="font-mono tabular-nums">{req.asset.tag}</span> - {req.asset.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>Requested by {"hidden" in req.requestedBy ? "Not shown" : req.requestedBy.name}</span>
                          <span className="tabular-nums">{new Date(req.requestedAt).toLocaleDateString()}</span>
                          {req.pathwayLabel && <span>Pathway: {req.pathwayLabel}</span>}
                        </div>
                      </div>
                      <Badge variant="warning">
                        {req.statusLabel}
                      </Badge>
                    </div>

                    <div className="p-3 bg-muted/40 border border-border rounded-lg text-xs text-foreground leading-relaxed whitespace-pre-line">
                      {req.reason}
                    </div>

                    <div className="pt-1">
                      <DisposalDecisionControls retirement={req} onDecided={syncFromDb} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isGlobalDbLoading && pendingDisposals.length === 0 && (
              <div className="flex flex-col items-center justify-center text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground text-xs bg-muted/20 gap-2">
                <CheckCircle2 className="text-primary/50 size-8" aria-hidden="true" />
                <p className="font-semibold text-foreground text-sm">No Retirement Requests</p>
                <p className="text-xs text-muted-foreground">Nothing is waiting for your approval.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  // 4. Inventory Report render
  const renderReports = () => {
    const assetSourceList: any[] = assets;

    const filteredAssets = filterInventoryReport(assetSourceList, {
      q: searchQuery,
      funding: fundingFilter,
      from: dateFilterStart,
      to: dateFilterEnd,
    });

    const triggerDownloadPDF = () => {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (fundingFilter && fundingFilter !== "ALL") params.set("funding", fundingFilter);
      if (dateFilterStart) params.set("from", dateFilterStart);
      if (dateFilterEnd) params.set("to", dateFilterEnd);
      const qs = params.toString();
      window.open(`/adric-director/reports/print${qs ? `?${qs}` : ""}`, "_blank");
    };

    const triggerExportCSV = () => {
      const quoteCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const headers = ["Asset ID", "ITS Property Tag", "Name", "Serial Number", "Manufacturer", "Category", "Funding", "Acquisition Date", "Valuation", "Present Value", "Availability", "Custodian", "Lab"];
      const rows = filteredAssets.map(a => [
        a.id,
        a.itsPropertyTag || "None",
        a.name,
        a.serial || a.serial_number || "",
        a.manufacturer || "",
        a.category || "",
        a.funding || "Unspecified",
        a.procurement_date || a.procured || "",
        a.cost || 0,
        a.presentValue ?? "",
        assetStatusLabel(a.status),
        a.custodian || "None",
        a.lab || ""
      ]);

      const csvContent = [
        headers.map(quoteCsv).join(","),
        ...rows.map(e => e.map(quoteCsv).join(","))
      ].join("\n");
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `AdRIC_Inventory_Report_${fundingFilter}_Funding.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    return (
      <div className="flex flex-col gap-6 print:bg-white print:text-black">
        {/* Filters Panel */}
        <Card className="print:hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-foreground">Inventory Report Filters</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="director-report-search" className="text-xs font-medium text-muted-foreground">Search Assets</Label>
                <div className="relative">
                  <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="director-report-search"
                    placeholder={ASSET_SEARCH_PLACEHOLDER}
                    className="pl-9 text-xs h-9"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="director-report-funding" className="text-xs font-medium text-muted-foreground">Funding Source</Label>
                <select
                  id="director-report-funding"
                  value={fundingFilter}
                  onChange={e => setFundingFilter(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="ALL">All Funding Sources</option>
                  <option value="GOVERNMENT">Government (DOST, CHED, USAST)</option>
                  <option value="PRIVATE">Private / Internal (USAID, Internal, Personal)</option>
                  <option value="DOST">DOST Funded</option>
                  <option value="CHED">CHED Funded</option>
                  <option value="USAID">USAID Funded</option>
                  <option value="USAST">USAST Funded</option>
                  <option value="Internal Grants">Internal Grants</option>
                  <option value={PERSONAL_FUNDING}>{PERSONAL_FUNDING}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="director-report-date-start" className="text-xs font-medium text-muted-foreground">Acquisition Start Date</Label>
                <Input
                  id="director-report-date-start"
                  type="date"
                  className="text-xs h-9"
                  value={dateFilterStart}
                  onChange={e => setDateFilterStart(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="director-report-date-end" className="text-xs font-medium text-muted-foreground">Acquisition End Date</Label>
                <Input
                  id="director-report-date-end"
                  type="date"
                  className="text-xs h-9"
                  value={dateFilterEnd}
                  onChange={e => setDateFilterEnd(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-end border-t border-border pt-4">
              <Button variant="outline" size="sm" className="h-9" onClick={triggerDownloadPDF}>
                <Printer className="size-4" aria-hidden="true" />
                Download PDF
              </Button>
              <Button size="sm" className="h-9" onClick={triggerExportCSV}>
                <Download className="size-4" aria-hidden="true" />
                Export CSV
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Inventory Report Table */}
        <Card className="print:border-none print:shadow-none print:bg-white print:text-black">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div className="flex flex-col gap-1">
              <CardTitle className="text-sm font-semibold text-foreground print:text-slate-800 tabular-nums">
                Inventory Report ({isDashboardLoading ? "..." : `${filteredAssets.length} assets`})
              </CardTitle>
              <p className="text-xs text-muted-foreground print:block hidden">
                Generated on {new Date().toLocaleString()}, DLSU AdRIC Director Office
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="print:border-slate-300">
                  <TableRow className="print:border-slate-300">
                    <TableHead className="text-xs font-semibold print:text-slate-800">Asset ID</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800">Property Tags</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800">Details</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-center">Funding</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-center">Acquired</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-right">Valuation</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-right">Present Value</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-right">Availability and Custodian</TableHead>
                    <TableHead className="text-xs font-semibold print:text-slate-800 text-right print:hidden">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isDashboardLoading ? (
                    <>
                      {[1, 2, 3, 4, 5, 6].map(i => (
                        <TableRow key={i}>
                          <TableCell colSpan={9} className="p-3">
                            <Skeleton className="h-10 w-full rounded-md" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </>
                  ) : filteredAssets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-12 text-muted-foreground text-xs">
                        No assets match these filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAssets.map(item => {
                      const isDisposed = item.status === "RETIRED";
                      const itemValuation = Number(item.cost || item.acquisition_value || 0);
                      const itemFunding = item.funding || "Unspecified";
                      const itemProcured = item.procurement_date || item.procured || "N/A";

                      return (
                        <TableRow key={item.id} className="print:border-slate-200">
                          <TableCell className="font-mono tabular-nums text-xs text-primary print:text-slate-900 font-semibold">{item.id}</TableCell>
                          <TableCell className="text-xs">
                            <p className="font-mono tabular-nums text-foreground print:text-slate-900 font-medium">ITS: {item.itsPropertyTag || "None"}</p>
                            <p className="text-xs text-muted-foreground font-mono tabular-nums mt-0.5">TSG: {item.tsgPropertyTag || "None"}</p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-semibold text-foreground print:text-slate-900">{item.name}</p>
                            <p className="text-xs text-muted-foreground print:text-slate-600 mt-0.5">
                              {[item.lab, item.manufacturer, `S/N: ${item.serial || item.serial_number || "N/A"}`].filter(Boolean).join(", ")}
                            </p>
                          </TableCell>
                          <TableCell className="text-center text-xs font-medium text-muted-foreground print:text-slate-800">{itemFunding}</TableCell>
                          <TableCell className="text-center text-xs font-mono tabular-nums text-muted-foreground print:text-slate-800">{itemProcured}</TableCell>
                          <TableCell className="text-right text-xs font-mono tabular-nums font-medium text-muted-foreground print:text-slate-800">
                            PHP {itemValuation.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right text-xs font-mono tabular-nums font-medium text-muted-foreground print:text-slate-800">
                            {item.presentValue !== null && item.presentValue !== undefined
                              ? `PHP ${Number(item.presentValue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            {isDisposed ? (
                              <div className="flex flex-col items-end gap-1">
                                <Badge variant="destructive">Retired</Badge>
                                <p className="text-xs text-muted-foreground font-mono tabular-nums">ID: {item.disposalId}</p>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <Badge
                                  variant={
                                    item.status === "AVAILABLE"
                                      ? "success"
                                      : item.status === "ON_LOAN"
                                        ? "info"
                                        : "warning"
                                  }
                                >
                                  {assetStatusLabel(item.status)}
                                </Badge>
                                <p className="text-xs text-muted-foreground print:text-slate-600">{item.custodian || "None"}</p>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right print:hidden">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-primary hover:text-primary text-xs font-medium"
                              onClick={() => setSelectedAssetForAudit(item)}
                            >
                              History
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Detailed Lifecycle Modal */}
        {selectedAssetForAudit && (
          <Dialog open={!!selectedAssetForAudit} onOpenChange={open => { if (!open) setSelectedAssetForAudit(null); }}>
            <DialogContent className="max-w-2xl bg-card border border-border text-card-foreground max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
                  <div className="flex flex-col gap-1">
                    <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                      <Tag className="text-primary size-4" aria-hidden="true" />
                      Asset History: <span className="font-mono tabular-nums">{selectedAssetForAudit.id}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Repairs, inspections, and retirement of this asset.
                    </DialogDescription>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open(`/adric-director/assets/${encodeURIComponent(selectedAssetForAudit.id)}/history/print`, "_blank")}
                    >
                      <Printer className="size-3.5" aria-hidden="true" />
                      Download PDF
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => exportLifecycleCSV(selectedAssetForAudit)}
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                      Export CSV
                    </Button>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex flex-col gap-6 py-3">
                {/* 1. Core Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/40 p-4 border border-border rounded-xl text-xs text-muted-foreground leading-relaxed">
                  <div className="flex flex-col gap-1.5">
                    <p>Asset Name: <span className="font-semibold text-foreground">{selectedAssetForAudit.name}</span></p>
                    <p>Serial Number: <span className="font-mono tabular-nums text-foreground">{selectedAssetForAudit.serial}</span></p>
                    <p>Manufacturer: <span className="text-foreground">{selectedAssetForAudit.manufacturer}</span></p>
                    <p>Funding Source: <span className="font-semibold text-primary">{selectedAssetForAudit.funding}</span></p>
                    <p>Acquisition Date: <span className="font-mono tabular-nums text-foreground">{selectedAssetForAudit.procured}</span></p>
                  </div>
                  <div className="flex flex-col gap-1.5 sm:border-l sm:border-border sm:pl-4">
                    <p>ITS Property Tag: <span className="font-mono tabular-nums text-primary font-medium">{selectedAssetForAudit.itsPropertyTag || "None"}</span></p>
                    <p>TSG Property Tag: <span className="font-mono tabular-nums text-primary font-medium">{selectedAssetForAudit.tsgPropertyTag || "None"}</span></p>
                    <p>Purchase Valuation: <span className="font-mono tabular-nums text-foreground">PHP {selectedAssetForAudit.cost?.toLocaleString() || "0"}</span></p>
                    <p>Availability: <span className="font-semibold text-primary">{assetStatusLabel(selectedAssetForAudit.status)}</span></p>
                  </div>
                </div>

                {/* 2. Repair & Maintenance Logs */}
                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-semibold text-foreground border-b border-border pb-1.5 flex items-center gap-1.5">
                    <Wrench className="size-3.5 text-primary" aria-hidden="true" />
                    Repair and Maintenance Logs
                  </h4>
                  {tickets.filter(t => t.asset.tag === selectedAssetForAudit.id).length > 0 ? (
                    <div className="divide-y divide-border border-b border-border">
                      {tickets.filter(t => t.asset.tag === selectedAssetForAudit.id).map(r => (
                        <div key={r.maintenanceId} className="py-3 text-xs flex flex-col gap-1.5">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono tabular-nums font-semibold text-foreground">MNT-{r.maintenanceId}</span>
                              <span className="text-warning font-medium">{r.issueType?.name ?? r.typeLabel}</span>
                            </div>
                            <Badge variant="success">{r.statusLabel}</Badge>
                          </div>
                          <p className="text-muted-foreground leading-relaxed">{r.issueDescription}</p>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            <span>Reported by {"hidden" in r.reportedBy ? "Not shown" : r.reportedBy.name}</span>
                            <span className="tabular-nums">{new Date(r.reportedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground py-1">No technical repair logs registered.</p>
                  )}
                </div>

                {/* 3. Routine Inspections */}
                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-semibold text-foreground border-b border-border pb-1.5 flex items-center gap-1.5">
                    <ClipboardCheck className="size-3.5 text-primary" aria-hidden="true" />
                    Routine Inspection Reports
                  </h4>
                  {(selectedAssetForAudit.asset_reports && selectedAssetForAudit.asset_reports.length > 0) ? (
                    <div className="divide-y divide-border border-b border-border">
                      {selectedAssetForAudit.asset_reports.map((rpt: any, idx: number) => (
                        <div key={rpt.id || rpt.reportId || idx} className="py-3 text-xs flex flex-wrap justify-between items-center gap-2">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">{rpt.reportedBy || rpt.inspector || "Staff"}</span>
                              <span className="text-xs text-muted-foreground font-mono tabular-nums">({rpt.reportDate || rpt.date_logged || rpt.date || "N/A"})</span>
                            </div>
                            <p className="text-xs text-muted-foreground">{rpt.remarks || rpt.description || rpt.notes || "Routine physical inspection logged."}</p>
                          </div>
                          <Badge variant="success">
                            {rpt.condition || rpt.status || "VERIFIED"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground py-1">No physical routine inspections logged.</p>
                  )}
                </div>

                {/* 4. Retirement Details if Retired */}
                {selectedAssetForAudit.status === "RETIRED" && selectedAssetForAudit.disposalDetails && (
                  <div className="flex flex-col gap-2 p-4 bg-destructive-subtle border border-destructive/30 rounded-xl">
                    <h4 className="text-xs font-semibold text-destructive-subtle-foreground flex items-center gap-1.5">
                      <XCircle className="size-3.5" aria-hidden="true" />
                      Retirement Details
                    </h4>
                    <div className="text-xs text-foreground font-mono tabular-nums flex flex-col gap-1.5 leading-relaxed">
                      <p><span className="font-semibold">Retirement ID:</span> {selectedAssetForAudit.disposalId}</p>
                      <p><span className="font-semibold">Retirement Date:</span> {selectedAssetForAudit.disposalDetails.decommissionDate}</p>
                      <p><span className="font-semibold">Retired By:</span> {selectedAssetForAudit.disposalDetails.decommissionedBy}</p>
                      <p><span className="font-semibold">Pathway:</span> {selectedAssetForAudit.disposalDetails.disposalPathway}</p>
                      <p><span className="font-semibold">Breakdown Reasons:</span> {selectedAssetForAudit.disposalDetails.breakdownReasons}</p>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="mt-2">
                <Button onClick={() => setSelectedAssetForAudit(null)}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 font-sans">
      {/* Page Header */}
      {activeTab !== "analytics" && (
        <div className="print:hidden">
          <h1 className="text-2xl font-semibold text-foreground">{TAB_TITLES[activeTab]}</h1>
        </div>
      )}

      {/* Tabs rendering */}
      {activeTab === "overview" && renderOverview()}
      {activeTab === "analytics" && renderAnalytics()}
      {activeTab === "clearance-disposal" && renderClearanceDisposal()}
      {activeTab === "reports" && renderReports()}
    </div>
  );
}