/**
 * Director analytics: portfolio value, location and status, funding, and utilization widgets.
 * Layer: feature component. Called by pages/director/AdRICDirectorDashboard.tsx (analytics tab).
 * Calls: features/analytics/insights/InsightsPanel.tsx, features/analytics/utilization/LoansPerWeekChart.tsx, features/analytics/director/LoanFlowSankey.tsx, api/analytics.api.ts getDirectorAnalytics(), state/serverData.tsx (assets, reports, loans, pending disposals).
 * Used by: AdRIC Director.
 */
import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { useServerData } from "@web/state/serverData";
import * as analyticsApi from "@web/api/analytics.api";
import { InsightsPanel } from "@web/features/analytics/insights/InsightsPanel";
import { LoansPerWeekChart } from "@web/features/analytics/utilization/LoansPerWeekChart";
import { LoanFlowSankey, type LoanFlowRow } from "@web/features/analytics/director/LoanFlowSankey";
import { CAMPUS_LABELS } from "@shared/constants/campuses";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { Badge } from "@web/components/ui/badge";
import { Button } from "@web/components/ui/button";
import { Skeleton } from "@web/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  LineChart,
  Line
} from "recharts";
import {
  FileCheck,
  TrendingUp,
  Building2,
  Maximize2,
  ExternalLink,
  ArrowRightLeft,
  PieChart as PieIcon
} from "lucide-react";

const cardAnimation = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } }
};

const CHART_PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const;

const CHART_PALETTE_INNER = [
  "color-mix(in srgb, var(--chart-1) 65%, var(--card))",
  "color-mix(in srgb, var(--chart-2) 65%, var(--card))",
  "color-mix(in srgb, var(--chart-3) 65%, var(--card))",
  "color-mix(in srgb, var(--chart-4) 65%, var(--card))",
  "color-mix(in srgb, var(--chart-5) 65%, var(--card))",
] as const;

const TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: "var(--card)",
  borderColor: "var(--border)",
  color: "var(--foreground)",
  borderRadius: "8px",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums",
};

/** Filters the Director view passes down to its widgets. */
export interface DirectorAnalyticsProps {
  selectedLabFilter?: string;
  startDate?: string;
  endDate?: string;
  setStartDate?: (val: string) => void;
  setEndDate?: (val: string) => void;
}

// Macro & Financial View (Portfolio Value KPI, Pending Disposal Count, Location vs Status Stacked Column, Line Graph Audit Compliance)
/**
 * Portfolio value and pending disposal KPIs, the location by status chart, the loan flow, and audit compliance over time.
 * Calls analyticsApi.getDirectorAnalytics() with the lab and date filters. Shows a loading state until the server
 * answers, and a message when it fails: it never shows an estimate from the shared lists first.
 *
 * @param selectedLabFilter lab to scope to, or "All Labs"
 * @param startDate start of the date range, or empty for no limit
 * @param endDate end of the date range, or empty for no limit
 */
export const MacroFinancialSection: React.FC<DirectorAnalyticsProps> = ({
  selectedLabFilter = "All Labs",
  startDate = "",
  endDate = "",
  setStartDate,
  setEndDate,
}) => {
  const [apiData, setApiData] = useState<any>(null);
  const [isLoadingApi, setIsLoadingApi] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    // The old answer goes at once, so no figure from another filter stays on screen while this one loads.
    setApiData(null);
    setLoadFailed(false);
    setIsLoadingApi(true);
    const params = new URLSearchParams();
    if (selectedLabFilter && selectedLabFilter !== "All Labs" && selectedLabFilter !== "All") {
      params.append("lab", selectedLabFilter);
    }
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);

    analyticsApi.getDirectorAnalytics(params.toString())
      .then(json => {
        if (!isMounted) return;
        if (json.success && json.data) setApiData(json.data);
        else setLoadFailed(true);
      })
      .catch(err => {
        console.error("Failed to fetch director analytics from server:", err);
        if (isMounted) setLoadFailed(true);
      })
      .finally(() => {
        if (isMounted) setIsLoadingApi(false);
      });

    return () => { isMounted = false; };
  }, [selectedLabFilter, startDate, endDate]);

  const waiting = isLoadingApi || !apiData;
  const totalValuation: number = apiData?.totalPortfolioValue ?? 0;
  const pendingDisposalsCount: number = apiData?.pendingDisposalsCount ?? 0;

  // Stacked column chart: the three campuses by status, as the server counted them.
  const locationStatusData = useMemo(() => {
    return (apiData?.locationStatusData ?? []).map((d: any) => ({
      location: `${CAMPUS_LABELS[d.location as keyof typeof CAMPUS_LABELS] ?? d.location} Campus`,
      AVAILABLE: d.AVAILABLE || 0,
      ON_LOAN: d.ON_LOAN || 0,
      MAINTENANCE: d.MAINTENANCE || 0,
    }));
  }, [apiData]);

  // The loans handed over per campus, home lab, and borrower's lab, as the server counted them.
  const loanFlowData: LoanFlowRow[] = apiData?.loanFlowData ?? [];

  // Inspection reports per month, as the server counted them (empty when none is in the range).
  const auditComplianceData: { month: string; count: number }[] = apiData?.auditComplianceData ?? [];

  /** What a figure shows while the server has not answered: a skeleton bar, or the failure message. */
  const waitingFor = (barClass: string) =>
    loadFailed
      ? <p className="text-xs font-medium text-destructive mt-2">Could not load. Reload the page.</p>
      : <Skeleton className={`${barClass} mt-1`} />;

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible" className="flex flex-col gap-6">
      {/* Date Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
        <span className="text-xs font-semibold text-foreground">Date range</span>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="director-date-start" className="text-muted-foreground font-medium">From</label>
          <input
            id="director-date-start"
            type="date"
            value={startDate}
            onChange={e => setStartDate && setStartDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-xs text-foreground font-medium focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="director-date-end" className="text-muted-foreground font-medium">To</label>
          <input
            id="director-date-end"
            type="date"
            value={endDate}
            onChange={e => setEndDate && setEndDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-xs text-foreground font-medium focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>
        {(startDate || endDate) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setStartDate && setStartDate(""); setEndDate && setEndDate(""); }}
            className="text-destructive hover:text-destructive hover:bg-destructive-subtle"
          >
            Reset dates
          </Button>
        )}
      </div>

      {/* 1. KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Total Portfolio Value</p>
            {waiting ? waitingFor("h-9 w-44") : (
              <h2 className="text-2xl font-semibold text-primary font-mono tabular-nums metric-value">
                PHP {totalValuation.toLocaleString()}
              </h2>
            )}
            <p className="text-xs text-muted-foreground">Total value of the filtered assets</p>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Pending Retirement Items</p>
            {waiting ? waitingFor("h-9 w-28") : (
              <h2 className="text-2xl font-semibold text-warning font-mono tabular-nums metric-value">
                {pendingDisposalsCount} {pendingDisposalsCount === 1 ? "Item" : "Items"}
              </h2>
            )}
            <p className="text-xs text-muted-foreground">Filtered retirement requests waiting for your approval</p>
          </div>
        </Card>
      </div>

      {/* 2. Expanded Full-Width Stacked Column Chart (Location vs Status) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Building2 className="size-4 text-primary" aria-hidden="true" />
            Assets by Campus and Availability
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          {waiting ? (
            loadFailed ? (
              <div className="h-72 w-full flex items-center justify-center text-xs text-destructive">
                Could not load the campus counts. Reload the page.
              </div>
            ) : (
              <div aria-busy="true" aria-label="Loading campus availability data">
                <Skeleton className="h-72 w-full rounded-lg" />
              </div>
            )
          ) : (
            <div className="h-72" role="img" aria-label="Stacked bar chart of assets by campus and availability">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={locationStatusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="location" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                  <YAxis stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} cursor={{ fill: "var(--muted)" }} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="AVAILABLE" stackId="statusStack" fill="var(--chart-1)" name="Available" />
                  <Bar dataKey="ON_LOAN" stackId="statusStack" fill="var(--chart-4)" name="On Loan" />
                  <Bar dataKey="MAINTENANCE" stackId="statusStack" fill="var(--chart-5)" name="Maintenance" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {(startDate || endDate) && (
            <p className="text-xs text-muted-foreground mt-2">
              With a date range, only assets procured in the range are counted. Assets without a procurement date are excluded.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 3. Loan flow: campus, home lab, borrower's lab */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <ArrowRightLeft className="size-4 text-primary" aria-hidden="true" />
            Where assets go on loan
          </CardTitle>
          <CardDescription className="text-xs">
            Campus to home lab to borrower's lab. Loans handed over in the selected range.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {waiting ? (
            loadFailed ? (
              <div className="h-72 w-full flex items-center justify-center text-xs text-destructive">
                Could not load the loan flow. Reload the page.
              </div>
            ) : (
              <div aria-busy="true" aria-label="Loading loan flow data">
                <Skeleton className="h-72 w-full rounded-lg" />
              </div>
            )
          ) : (
            <LoanFlowSankey rows={loanFlowData} colors={CHART_PALETTE} />
          )}
        </CardContent>
      </Card>

      {/* 4. Inspection reports per month */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileCheck className="size-4 text-primary" aria-hidden="true" />
            Inspection Reports per Month
          </CardTitle>
          <CardDescription className="text-xs">
            Inspection reports filed each month.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {waiting ? (
            loadFailed ? (
              <div className="h-64 w-full flex items-center justify-center text-xs text-destructive">
                Could not load the inspection reports. Reload the page.
              </div>
            ) : (
              <div aria-busy="true" aria-label="Loading inspection reports timeline">
                <Skeleton className="h-64 w-full rounded-lg" />
              </div>
            )
          ) : auditComplianceData.length === 0 ? (
            <div className="h-64 w-full flex items-center justify-center text-xs text-muted-foreground">
              No inspection reports in this range.
            </div>
          ) : (
            <div className="h-64" role="img" aria-label="Line chart of inspection reports filed per month">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={auditComplianceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                  <YAxis stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "var(--chart-1)" }}
                    name="Asset Reports Logged"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Funding Capital & Valuation Breakdown (Nested PieChart + Values Breakdown Side Panel)
/**
 * Asset value broken down by funding source, from the shared asset list.
 *
 * @param selectedLabFilter lab to scope to, or "All Labs"
 */
export const FundingValuationWidget: React.FC<DirectorAnalyticsProps> = ({ selectedLabFilter = "All Labs" }) => {
  const { assets: dbAssetsList } = useServerData();

  const filteredAssets = useMemo(() => {
    if (selectedLabFilter === "All Labs" || selectedLabFilter === "All") return dbAssetsList;
    const targetLab = selectedLabFilter.toLowerCase();
    return dbAssetsList.filter(a => {
      const assetLab = (a.lab || "").toLowerCase();
      const assetTag = (a.id || a.asset_tag || "").toLowerCase();
      return assetLab === targetLab || assetTag.startsWith(targetLab + "-");
    });
  }, [dbAssetsList, selectedLabFilter]);

  const outer = useMemo(() => {
    const map: Record<string, number> = {};
    filteredAssets.forEach(a => {
      const fund = a.funding || "DLSU University";
      const val = Number(a.cost || a.acquisition_value || 0);
      map[fund] = (map[fund] || 0) + val;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredAssets]);

  const inner = useMemo(() => {
    const map: Record<string, number> = {};
    filteredAssets.forEach(a => {
      const cat = a.category || "General Asset";
      const val = Number(a.cost || a.acquisition_value || 0);
      map[cat] = (map[cat] || 0) + val;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredAssets]);

  const totalValuation = outer.reduce((sum: number, item: any) => sum + Number(item.value || 0), 0);

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card>
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <PieIcon className="size-4 text-primary" aria-hidden="true" />
              Value by Funding Source
            </CardTitle>
            <CardDescription className="text-xs">
              Total valuation grouped by funding source (outer ring) and asset category (inner ring).
            </CardDescription>
          </div>
          <Badge variant="secondary" className="font-mono tabular-nums px-3 py-1 text-xs">
            Total Capital: PHP {totalValuation.toLocaleString()}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Nested Pie Chart */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center gap-2">
              <div
                className="h-72 w-full flex items-center justify-center"
                role="img"
                aria-label="Donut chart of asset value by funding source and category"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={outer} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={110} innerRadius={70} paddingAngle={2}>
                      {outer.map((_entry: any, index: number) => (
                        <Cell key={`outer-${index}`} fill={CHART_PALETTE[index % CHART_PALETTE.length]} />
                      ))}
                    </Pie>
                    <Pie data={inner} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={30} outerRadius={60}>
                      {inner.map((_entry: any, index: number) => (
                        <Cell key={`inner-${index}`} fill={CHART_PALETTE_INNER[index % CHART_PALETTE_INNER.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: any) => `PHP ${Number(value).toLocaleString()}`}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="size-2.5 rounded-full bg-chart-1 inline-block" aria-hidden="true" />
                  Outer ring: Funding source
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="size-2.5 rounded-full bg-chart-2 inline-block" aria-hidden="true" />
                  Inner ring: Category
                </span>
              </div>
            </div>

            {/* Right Column: Itemized Valuation Breakdown Lists */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Funding Source Allocations (Outer Ring)
                </h4>
                <div className="divide-y divide-border border-t border-b border-border">
                  {outer.map((item: any, idx: number) => {
                    const pct = totalValuation ? ((item.value / totalValuation) * 100).toFixed(1) : "0.0";
                    const color = CHART_PALETTE[idx % CHART_PALETTE.length];
                    return (
                      <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                          <div className="min-w-0">
                            <span className="font-medium text-foreground block truncate">{item.name}</span>
                            <span className="text-xs text-muted-foreground font-mono tabular-nums">{pct}% of total</span>
                          </div>
                        </div>
                        <span className="font-semibold text-foreground font-mono tabular-nums shrink-0">
                          PHP {Number(item.value).toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Asset Category Sub-Allocations (Inner Ring)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y sm:divide-y-0 border-t border-border pt-2">
                  {inner.map((item: any, idx: number) => {
                    const color = CHART_PALETTE_INNER[idx % CHART_PALETTE_INNER.length];
                    return (
                      <div key={idx} className="py-2 border-b border-border flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                          <span className="font-medium text-foreground truncate">{item.name}</span>
                        </div>
                        <span className="font-medium text-foreground font-mono tabular-nums shrink-0">
                          PHP {Number(item.value).toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Descriptive - Asset Utilization & Procurement Justifier (Maximizable Preview)
/**
 * Most and least used assets, from the shared asset and loan lists.
 *
 * @param selectedLabFilter lab to scope to, or "All Labs"
 */
export const TopUtilizationWidget: React.FC<DirectorAnalyticsProps> = ({ selectedLabFilter = "All Labs" }) => {
  const [isMaximized, setIsMaximized] = useState(false);
  const { assets: dbAssetsList, dbLoans } = useServerData();

  const filteredAssets = useMemo(() => {
    if (selectedLabFilter === "All Labs" || selectedLabFilter === "All") return dbAssetsList;
    const targetLab = selectedLabFilter.toLowerCase();
    return dbAssetsList.filter(a => {
      const assetLab = (a.lab || "").toLowerCase();
      const assetTag = (a.id || a.asset_tag || "").toLowerCase();
      return assetLab === targetLab || assetTag.startsWith(targetLab + "-");
    });
  }, [dbAssetsList, selectedLabFilter]);

  const topAssets = useMemo(() => {
    return filteredAssets.slice(0, 10).map((a) => {
      const loanCount = (dbLoans || []).filter(l => l.asset_id === a.id || l.assetId === a.id || l.asset_tag === a.id || l.asset_tag === a.asset_tag).length;
      const calculatedBorrowCount = loanCount + (a.status === "ON_LOAN" ? 1 : 0);
      const borrowCount = Math.max(1, calculatedBorrowCount);
      return {
        assetId: a.id,
        assetName: a.name,
        assetTag: a.id,
        category: a.category,
        borrowCount
      };
    }).sort((a, b) => b.borrowCount - a.borrowCount);
  }, [filteredAssets, dbLoans]);

  const previewData = topAssets.slice(0, 3);

  return (
    <>
      <motion.div variants={cardAnimation} initial="hidden" animate="visible">
        <Card className="flex flex-col justify-between h-full">
          <CardHeader className="pb-2 flex flex-row flex-wrap items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" aria-hidden="true" />
                Asset Use
              </CardTitle>
              <CardDescription className="text-xs">
                Top utilized assets ranking to support procurement planning.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsMaximized(true)}
              className="shrink-0"
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              Expand
            </Button>
          </CardHeader>

          <CardContent className="pt-0 pb-2">
            <div className="h-44" role="img" aria-label="Horizontal bar chart of top 3 most borrowed assets">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={previewData} margin={{ top: 5, right: 20, left: 35, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="assetName" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} width={130} />
                  <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="borrowCount" fill="var(--chart-1)" radius={[0, 4, 4, 0]} name="Checkout / Loan Frequency" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>

          <div className="px-5 pb-4 pt-3 flex items-center justify-between border-t border-border text-xs">
            <span className="text-muted-foreground tabular-nums">Showing top 3 of {topAssets.length} tracked items</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMaximized(true)}
              className="text-primary hover:text-primary"
            >
              View full {topAssets.length}-item ranking
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Maximized Dialog Modal */}
      <Dialog open={isMaximized} onOpenChange={setIsMaximized}>
        <DialogContent className="w-[96vw] max-w-6xl max-h-[90vh] overflow-y-auto bg-card border-border text-card-foreground rounded-xl p-6 my-auto">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <TrendingUp className="size-5 text-primary" aria-hidden="true" />
              Procurement Justifier: Complete {topAssets.length}-Item Asset Utilization Ranking
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Full institute-wide checkout frequency log for procurement planning.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-6 my-3">
            <div className="h-64" role="img" aria-label={`Horizontal bar chart of top ${topAssets.length} utilized assets`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={topAssets} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="assetName" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} width={175} />
                  <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="borrowCount" fill="var(--chart-1)" radius={[0, 4, 4, 0]} name="Checkout / Loan Frequency" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="text-xs font-semibold text-foreground">Rank</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground">Asset Tag and Name</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground">Category</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground text-center">Loan Frequency</TableHead>
                    <TableHead className="text-right text-xs font-semibold text-foreground">Procurement Priority</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topAssets.map((item: any, index: number) => (
                    <TableRow key={item.assetId} className="text-xs">
                      <TableCell className="font-semibold text-primary font-mono tabular-nums">#{index + 1}</TableCell>
                      <TableCell className="font-medium text-foreground">
                        <div>{item.assetName}</div>
                        <div className="text-xs text-muted-foreground font-mono tabular-nums">{item.assetTag}</div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.category}</TableCell>
                      <TableCell className="text-center font-medium text-foreground font-mono tabular-nums">
                        {item.borrowCount} {item.borrowCount === 1 ? "Checkout" : "Checkouts"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={index < 3 ? "destructive" : index < 6 ? "warning" : "success"}>
                          {index < 3 ? "High Duplicate Demand" : index < 6 ? "Moderate Demand" : "Sufficient Capacity"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <DialogFooter className="border-t border-border pt-3">
            <Button onClick={() => setIsMaximized(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

// Master AdRIC Director Dashboard Analytics View
/**
 * The Director's analytics screen: holds the lab and date filters and lays out four widgets
 * (macro and financial, funding, utilization). Takes no props.
 */
export const DirectorAnalyticsView: React.FC = () => {
  const [selectedLabFilter, setSelectedLabFilter] = useState<string>("All Labs");
  const [selectedTerm, setSelectedTerm] = useState<string>("AY 2025-2026 Term 2");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const { lookups } = useFormLookups();

  return (
    <div className="flex flex-col gap-6 text-foreground font-sans">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <Building2 className="size-6 text-primary" aria-hidden="true" />
            Analytics
          </h1>
          <p className="text-xs text-muted-foreground">
            Value, funding, and use of assets across AdRIC.
          </p>
        </div>

        {/* Dynamic Lab & Term Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="director-filter-lab" className="text-xs font-medium text-muted-foreground">Lab</label>
            <select
              id="director-filter-lab"
              value={selectedLabFilter}
              onChange={e => setSelectedLabFilter(e.target.value)}
              className="h-9 text-xs font-medium bg-input-background border border-input rounded-md px-2.5 py-1.5 text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="All Labs">All Laboratories (DLSU Combined)</option>
              {(lookups?.labs ?? []).map(l => <option key={l.centerId} value={l.code}>{l.code} - {l.campusLabel}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="director-filter-term" className="text-xs font-medium text-muted-foreground">Term</label>
            <select
              id="director-filter-term"
              value={selectedTerm}
              onChange={e => setSelectedTerm(e.target.value)}
              className="h-9 text-xs font-medium bg-input-background border border-input rounded-md px-2.5 py-1.5 text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="AY 2025-2026 Term 2">AY 2025-2026 Term 2 (Current)</option>
              <option value="AY 2025-2026 Term 1">AY 2025-2026 Term 1</option>
              <option value="AY 2024-2025 Full Year">AY 2024-2025 Full Year</option>
              <option value="Custom Year Range">Custom Range (2023 - 2026)</option>
            </select>
          </div>

          <Badge variant="secondary" className="px-3 py-1 text-xs">
            Executive View
          </Badge>
        </div>
      </div>

      <InsightsPanel
        centerId={(lookups?.labs ?? []).find(l => l.code === selectedLabFilter)?.centerId ?? null}
      />

      <MacroFinancialSection
        selectedLabFilter={selectedLabFilter}
        startDate={startDate}
        endDate={endDate}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
      />

      <FundingValuationWidget selectedLabFilter={selectedLabFilter} />

      <TopUtilizationWidget selectedLabFilter={selectedLabFilter} />

      <LoansPerWeekChart centerId={(lookups?.labs ?? []).find(l => l.code === selectedLabFilter)?.centerId ?? null} />
    </div>
  );
};

export default DirectorAnalyticsView;
