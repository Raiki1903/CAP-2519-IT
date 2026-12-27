/**
 * Lab Head analytics: utilization, category mix, project allocation, and the overdue loans table for one lab.
 * Layer: feature component. Called by pages/lab-head/LabHeadDashboard.tsx (health tab).
 * Calls: api/analytics.api.ts getLabHeadAnalyticsRaw(), features/analytics/insights/InsightsPanel.tsx, features/analytics/utilization/LoansPerWeekChart.tsx.
 * Used by: Lab Head.
 */
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import * as analyticsApi from "@web/api/analytics.api";
import { InsightsPanel } from "@web/features/analytics/insights/InsightsPanel";
import { LoansPerWeekChart } from "@web/features/analytics/utilization/LoansPerWeekChart";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { Badge } from "@web/components/ui/badge";
import { Button } from "@web/components/ui/button";
import { Progress } from "@web/components/ui/progress";
import { Skeleton } from "@web/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@web/components/ui/dialog";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";
import {
  Users,
  Clock,
  Layers,
  Zap,
  Maximize2,
  ExternalLink
} from "lucide-react";

const cardAnimation = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const } }
};

const TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: "var(--card)",
  borderColor: "var(--border)",
  color: "var(--foreground)",
  borderRadius: "8px",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums",
};

// Operational & Localized View (Actionable Data Table for loans, Utilization Gauge, Category Breakdown Horizontal Bar Chart)
/**
 * Utilization gauge, category breakdown, and the lab's loan request list.
 * Calls analyticsApi.getLabHeadAnalyticsRaw().
 *
 * @param lab the lab the account heads, shown in the headings; the server answers for that lab whatever is sent
 */
export const LabHeadOperationalSection: React.FC<{ lab?: string }> = ({ lab = "" }) => {
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const { data, isLoading } = useQuery({
    queryKey: ["labhead-operational-analytics", lab, startDate, endDate],
    queryFn: async () => {
      try {
        const params = new URLSearchParams();
        if (lab) {
          params.set("labPrefix", lab);
          params.set("lab", lab);
        }
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        const res = await analyticsApi.getLabHeadAnalyticsRaw(params.toString());
        if (res.ok) {
          const json = await res.json();
          if (json.success) return json.data;
        }
      } catch (e) { }
      return null;
    }
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading lab analytics">
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const loans = data?.loans || [];
  const utilization = data?.utilization || { utilizationPercentage: 0, onLoanCount: 0, notOnLoanCount: 0, totalAssetsCount: 0 };
  const categoryData = data?.categoryData || [];

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible" className="flex flex-col gap-6">
      {/* Dynamic Date Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
        <span className="text-xs font-semibold text-foreground">Date range ({lab})</span>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="labhead-date-start" className="text-muted-foreground font-medium">From</label>
          <input
            id="labhead-date-start"
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-xs text-foreground font-medium focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="labhead-date-end" className="text-muted-foreground font-medium">To</label>
          <input
            id="labhead-date-end"
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-xs text-foreground font-medium focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>
        {(startDate || endDate) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setStartDate(""); setEndDate(""); }}
            className="text-destructive hover:text-destructive hover:bg-destructive-subtle"
          >
            Reset filters
          </Button>
        )}
      </div>

      {/* Utilization Gauge & Category Horizontal Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Progress Bar / Utilization */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Zap className="size-4 text-primary" aria-hidden="true" />
                Assets On Loan
              </h3>
              <Badge variant="success" className="tabular-nums">
                {utilization.utilizationPercentage}% On Loan
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Share of your lab's assets that are on loan now.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-medium tabular-nums">
              <span className="text-foreground">On loan: {utilization.onLoanCount} units</span>
              <span className="text-muted-foreground">Not on loan: {utilization.notOnLoanCount} units</span>
            </div>

            <Progress
              value={utilization.utilizationPercentage}
              className="h-3"
              aria-label="Percentage of lab assets on loan"
            />

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-border text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">On Loan</span>
                <span className="font-semibold text-primary text-base font-mono tabular-nums metric-value">
                  {utilization.onLoanCount} Assets
                </span>
              </div>
              <div className="flex flex-col gap-0.5 border-l border-border pl-4">
                <span className="text-xs text-muted-foreground">Not on loan</span>
                <span className="font-semibold text-foreground text-base font-mono tabular-nums metric-value">
                  {utilization.notOnLoanCount} Assets
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* Horizontal Bar Chart (Category Breakdown) */}
        <Card className="p-5 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Layers className="size-4 text-primary" aria-hidden="true" />
              Asset Category Breakdown
            </h3>
            <p className="text-xs text-muted-foreground">
              Count of assets by category across the active inventory.
            </p>
          </div>

          <div className="h-60" role="img" aria-label={`Horizontal bar chart of asset counts by category in ${lab}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={categoryData} margin={{ left: 20, right: 20, top: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                <YAxis type="category" dataKey="category" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} width={110} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="count" fill="var(--chart-1)" radius={[0, 4, 4, 0]} name="Asset Count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Asset Loan Requests Table */}
      <Card className="p-5 flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-foreground">
          Asset Loan Requests
        </h3>
        {loans.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No loan requests recorded for {lab} in this period.
          </p>
        ) : (
          /* Fixed height: the list scrolls, and the header stays. The table's own sideways scroll moves to this box. */
          <div className="max-h-80 overflow-auto rounded-lg border border-border [&_[data-slot=table-container]]:overflow-visible">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow>
                  <TableHead className="text-xs font-semibold">Loan ID</TableHead>
                  <TableHead className="text-xs font-semibold">Asset Tag and Name</TableHead>
                  <TableHead className="text-xs font-semibold">Borrower</TableHead>
                  <TableHead className="text-xs font-semibold">Purpose</TableHead>
                  <TableHead className="text-xs font-semibold">Destination Lab</TableHead>
                  <TableHead className="text-xs font-semibold">Due Date</TableHead>
                  <TableHead className="text-xs font-semibold text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.map((loan: any) => {
                  const isPending = loan.status === "Pending" || loan.status === "pending";
                  const isApproved = loan.status === "Approved" || loan.status === "approved";

                  return (
                    <TableRow key={loan.loanId} className="text-xs">
                      <TableCell className="font-mono tabular-nums font-semibold text-primary">LOAN-{loan.loanId}</TableCell>
                      <TableCell className="font-medium text-foreground">{loan.asset} ({loan.assetId})</TableCell>
                      <TableCell>{loan.borrower}</TableCell>
                      <TableCell className="max-w-48 truncate">{loan.purpose}</TableCell>
                      <TableCell className="text-xs">{loan.destinationLab || "-"}</TableCell>
                      <TableCell className="text-xs font-mono tabular-nums text-muted-foreground">{loan.dueDate}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={isApproved ? "success" : isPending ? "warning" : "destructive"}>
                          {loan.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </motion.div>
  );
};

// Project-to-Asset Allocation Matrix (Treemap + Detail Modal)
/**
 * Which projects hold which of the lab's assets. Calls analyticsApi.getLabHeadAnalyticsRaw().
 *
 * @param lab the lab to show
 */
export const ProjectAllocationWidget: React.FC<{ lab: string }> = ({ lab }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  const { data: analyticsData } = useQuery({
    queryKey: ["labhead-analytics-data", lab],
    queryFn: async () => {
      try {
        const res = await analyticsApi.getLabHeadAnalyticsRaw(`labPrefix=${encodeURIComponent(lab)}&lab=${encodeURIComponent(lab)}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success) return json.data;
        }
      } catch (e) { }
      return null;
    }
  });

  const allocationItems = analyticsData?.projectAllocation || [];
  const previewItems = allocationItems.slice(0, 3);
  const totalUnits = allocationItems.reduce((acc: number, item: any) => acc + (item.count || item.size || 0), 0);

  return (
    <>
      <motion.div variants={cardAnimation} initial="hidden" animate="visible">
        <Card className="flex flex-col justify-between h-full">
          <CardHeader className="pb-2 flex flex-row flex-wrap items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Layers className="size-4 text-primary" aria-hidden="true" />
                Assets by Project
              </CardTitle>
              <CardDescription className="text-xs">
                In-use hardware proportion allocated across active research projects in {lab}.
              </CardDescription>
            </div>
            {allocationItems.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsMaximized(true)}
                className="shrink-0"
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
                Expand
              </Button>
            )}
          </CardHeader>

          <CardContent className="pt-0 pb-2">
            {allocationItems.length === 0 ? (
              <div className="h-44 flex items-center justify-center p-6 bg-muted/20 rounded-lg border border-dashed border-border text-center">
                <p className="text-xs text-muted-foreground">No active project allocations found for {lab}.</p>
              </div>
            ) : (
              /* Visual Tile Block Matrix Preview */
              <div className="h-48 grid grid-cols-12 gap-2" role="img" aria-label={`Project allocation tiles for ${lab}`}>
                <div className="col-span-6 bg-chart-1 text-primary-foreground p-3.5 rounded-lg flex flex-col justify-between">
                  <span className="text-xs font-semibold truncate">{previewItems[0]?.name || "Primary Project"}</span>
                  <div className="flex flex-col gap-0.5 tabular-nums">
                    <span className="text-xl font-semibold metric-value">{previewItems[0]?.count || 0} Units</span>
                    <span className="text-xs opacity-85 font-mono">{previewItems[0]?.pct || "0%"} share</span>
                  </div>
                </div>

                <div className="col-span-6 grid grid-rows-2 gap-2">
                  <div className="bg-chart-2 text-primary-foreground p-2.5 rounded-lg flex flex-col justify-between">
                    <span className="text-xs font-semibold truncate">{previewItems[1]?.name || "Secondary Project"}</span>
                    <div className="flex items-center justify-between tabular-nums">
                      <span className="text-xs font-semibold">{previewItems[1]?.count || 0} Units</span>
                      <span className="text-xs opacity-85 font-mono">{previewItems[1]?.pct || "0%"}</span>
                    </div>
                  </div>
                  <div className="bg-chart-3 text-primary-foreground p-2.5 rounded-lg flex flex-col justify-between">
                    <span className="text-xs font-semibold truncate">{previewItems[2]?.name || "Tertiary Project"}</span>
                    <div className="flex items-center justify-between tabular-nums">
                      <span className="text-xs font-semibold">{previewItems[2]?.count || 0} Units</span>
                      <span className="text-xs opacity-85 font-mono">{previewItems[2]?.pct || "0%"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>

          <div className="px-5 pb-4 pt-3 flex items-center justify-between border-t border-border text-xs">
            <span className="text-muted-foreground">Showing project hardware allocations in {lab}</span>
            {allocationItems.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsMaximized(true)}
                className="text-primary hover:text-primary"
              >
                View full allocation matrix
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Maximized Dialog Modal */}
      <Dialog open={isMaximized} onOpenChange={setIsMaximized}>
        <DialogContent className="w-[96vw] max-w-6xl max-h-[92vh] overflow-y-auto bg-card border-border text-card-foreground rounded-xl p-6 my-auto">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Layers className="size-5 text-primary" aria-hidden="true" />
              Assets by Project ({lab})
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-4 items-stretch">
            {/* Left Column: Visual Tile Matrix */}
            <div className="lg:col-span-8 lg:min-h-[420px] grid grid-cols-12 gap-3">
              <div className="col-span-12 lg:col-span-7 bg-chart-1 text-primary-foreground p-5 rounded-xl flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <Badge variant="outline" className="border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground w-fit tabular-nums">
                    Primary Allocation ({allocationItems[0]?.pct || "36.3%"} share)
                  </Badge>
                  <h4 className="text-xl font-semibold leading-snug">{allocationItems[0]?.name}</h4>
                  <p className="text-xs opacity-90 leading-relaxed">
                    The project with the most assets from your lab.
                  </p>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-2 border-t border-primary-foreground/20 pt-4">
                  <div className="flex flex-col gap-0.5 tabular-nums">
                    <span className="text-2xl font-semibold metric-value">{allocationItems[0]?.count || 45} Hardware Units</span>
                    <span className="text-xs opacity-90 font-mono">
                      Valuation: PHP {(Number(allocationItems[0]?.value || 12500000) / 1000000).toFixed(1)}M
                    </span>
                  </div>
                  <Badge variant="outline" className="border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground">
                    Active Allocation
                  </Badge>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-5 grid grid-rows-3 gap-3">
                <div className="bg-chart-2 text-primary-foreground p-4 rounded-xl flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{allocationItems[1]?.name}</div>
                    <div className="text-xs opacity-90 mt-0.5 tabular-nums">
                      {allocationItems[1]?.count || 32} Units ({allocationItems[1]?.pct} share)
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-right tabular-nums">
                    PHP {(Number(allocationItems[1]?.value || 8200000) / 1000000).toFixed(1)}M
                  </span>
                </div>

                <div className="bg-chart-3 text-primary-foreground p-4 rounded-xl flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{allocationItems[2]?.name}</div>
                    <div className="text-xs opacity-90 mt-0.5 tabular-nums">
                      {allocationItems[2]?.count || 28} Units ({allocationItems[2]?.pct} share)
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-right tabular-nums">
                    PHP {(Number(allocationItems[2]?.value || 6400000) / 1000000).toFixed(1)}M
                  </span>
                </div>

                <div className="bg-secondary text-secondary-foreground border border-primary/20 p-4 rounded-xl flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{allocationItems[3]?.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                      {allocationItems[3]?.count || 19} Units ({allocationItems[3]?.pct} share)
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-right tabular-nums">
                    PHP {(Number(allocationItems[3]?.value || 3100000) / 1000000).toFixed(1)}M
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Itemized Matrix Table */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-4 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5 border-border">
              <div className="flex flex-col gap-3">
                <h4 className="text-sm font-semibold text-foreground">
                  Project Allocation Summary
                </h4>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="text-xs font-semibold text-foreground px-2">Project</TableHead>
                        <TableHead className="text-xs font-semibold text-foreground text-center px-2">Units</TableHead>
                        <TableHead className="text-xs font-semibold text-foreground text-right px-2">Share</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {allocationItems.map((item: any, idx: number) => (
                        <TableRow key={idx} className="text-xs">
                          <TableCell className="font-medium text-primary py-2 px-2 truncate max-w-36" title={item.name}>
                            {item.name}
                          </TableCell>
                          <TableCell className="text-center font-medium text-foreground font-mono tabular-nums py-2 px-2">
                            {item.count || item.size}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-xs text-foreground py-2 px-2">
                            {item.pct}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex flex-col gap-2">
                <Badge variant="secondary" className="justify-center py-1 tabular-nums">
                  Total: {totalUnits} Hardware Units
                </Badge>
                <Button onClick={() => setIsMaximized(false)} className="w-full">
                  Close
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

// Custodianship & Delinquency Analytics (DataTable)
/**
 * Custodians with overdue assets in the lab. Calls analyticsApi.getLabHeadAnalyticsRaw().
 *
 * @param lab the lab to show
 */
export const DelinquencyTable: React.FC<{ lab: string }> = ({ lab }) => {
  const { data: analyticsData } = useQuery({
    queryKey: ["labhead-delinquencies-data", lab],
    queryFn: async () => {
      try {
        const res = await analyticsApi.getLabHeadAnalyticsRaw(`labPrefix=${encodeURIComponent(lab)}&lab=${encodeURIComponent(lab)}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success) return json.data;
        }
      } catch (e) { }
      return null;
    }
  });

  const delinquencies = analyticsData?.delinquencies || [];

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Clock className="size-4 text-destructive" aria-hidden="true" />
              Overdue Loans: {lab}
            </CardTitle>
            <CardDescription className="text-xs">
              Active asset loans assigned to students in {lab} past their expected return date. Reporting only.
            </CardDescription>
          </div>
          <Badge variant="destructive" className="tabular-nums">
            {delinquencies.length} Overdue {delinquencies.length === 1 ? "Item" : "Items"}
          </Badge>
        </CardHeader>
        <CardContent>
          {delinquencies.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No overdue student loans currently flagged in {lab}.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="text-xs font-semibold text-foreground">Asset Name and Tag</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground">Student Custodian</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground">Research Cohort or Project</TableHead>
                    <TableHead className="text-xs font-semibold text-foreground">Due Date</TableHead>
                    <TableHead className="text-right text-xs font-semibold text-foreground">Days Overdue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {delinquencies.map((item: any) => {
                    const isSevere = item.daysOverdue > 14;
                    return (
                      <TableRow key={item.id} className={isSevere ? "bg-destructive-subtle/50" : ""}>
                        <TableCell className="font-medium text-xs text-foreground">
                          <div>{item.assetName}</div>
                          <div className="text-xs text-muted-foreground font-mono tabular-nums">{item.assetTag}</div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium text-foreground">{item.custodian}</div>
                          <div className="text-xs text-muted-foreground">{item.email}</div>
                        </TableCell>
                        <TableCell className="text-xs text-foreground font-medium">
                          {item.project}
                        </TableCell>
                        <TableCell className="text-xs font-mono tabular-nums text-muted-foreground">
                          {new Date(item.dueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant={isSevere ? "destructive" : "warning"} className="tabular-nums">
                            {item.daysOverdue} days overdue
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Master Lab Head Dashboard Analytics View
/**
 * The Lab Head's analytics screen: lays out the remaining widgets for one lab.
 *
 * @param lab the lab the account heads, shown in the headings; the server answers for that lab whatever is sent
 */
// TODO(M-01): all widgets fetch GET /api/analytics/lab-head on their own, most with the same query, so one screen sends that request several times. Step 12 (analytics).
export const LabHeadAnalyticsView: React.FC<{ lab?: string }> = ({ lab = "" }) => {
  return (
    <div className="flex flex-col gap-6 text-foreground font-sans">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <Users className="size-6 text-primary" aria-hidden="true" />
            Analytics: {lab}
          </h1>
          <p className="text-xs text-muted-foreground">
            Loans, project use, and overdue items for your lab.
          </p>
        </div>
      </div>

      <InsightsPanel charts={{ overdueLoans: "Overdue Loans" }} />

      <LabHeadOperationalSection lab={lab} />

      <LoansPerWeekChart />

      <ProjectAllocationWidget lab={lab} />

      <DelinquencyTable lab={lab} />
    </div>
  );
};

export default LabHeadAnalyticsView;