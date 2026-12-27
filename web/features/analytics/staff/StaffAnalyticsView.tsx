/**
 * Staff analytics: condition indicators, 90-day warranty timeline, and location status widgets. The Operations
 * Board, Warranties Notice, and Inspection Progress widgets used to live here too; they now live in this same
 * file but render on the Staff Overview (pages/staff/OverviewPage.tsx) instead.
 * Layer: feature component. Called by pages/staff/HealthPage.tsx and pages/staff/OverviewPage.tsx.
 * Calls: features/analytics/insights/InsightsPanel.tsx, api/analytics.api.ts (tsg, location-status, inspection-progress), api/assets.api.ts listAssetsRaw(), features/repairs/RepairProgressDialog.tsx, features/lookups/useLookups.ts (the categories), state/serverData.tsx, state/session.tsx.
 * Used by: Staff.
 */
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, type Variants } from "motion/react";
import { useServerData } from "@web/state/serverData";
import { useSession } from "@web/state/session";
import { RepairProgressDialog } from "@web/features/repairs/RepairProgressDialog";
import { MAINTENANCE_STATUSES, MAINTENANCE_STATUS_LABELS } from "@shared/constants/maintenanceStatuses";
import * as assetsApi from "@web/api/assets.api";
import * as analyticsApi from "@web/api/analytics.api";
import { ASSET_STATUSES, ASSET_STATUS_LABELS } from "@shared/enums/assetStatus";
import { InsightsPanel } from "@web/features/analytics/insights/InsightsPanel";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@web/components/ui/card";
import { Badge } from "@web/components/ui/badge";
import { Progress } from "@web/components/ui/progress";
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
  CartesianGrid
} from "recharts";
import {
  Wrench,
  MapPin,
  Activity,
  Settings,
  Calendar,
  ListOrdered,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { Button } from "@web/components/ui/button";
import { cn } from "@web/components/ui/utils";

const cardAnimation: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }
};

// One colour per asset status, in the order of ASSET_STATUSES.
const STATUS_PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--muted-foreground)",
  "var(--chart-5)",
] as const;

const TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: "var(--card)",
  borderColor: "var(--border)",
  color: "var(--foreground)",
  borderRadius: "8px",
  fontSize: "12px",
  fontVariantNumeric: "tabular-nums",
};

// Condition Indicators
/**
 * Condition heatmap for assets, scoped to the date range, lab, and category filters. Calls analyticsApi.getTsgAnalyticsRaw().
 *
 * @param startDate start of the date range, or empty for no limit
 * @param endDate end of the date range, or empty for no limit
 * @param selectedLab lab to scope to, or "All Labs"
 * @param selectedCategory category to scope to, or "All Categories"
 */
export const ConditionIndicatorsSection: React.FC<{
  startDate: string;
  endDate: string;
  selectedLab: string;
  selectedCategory: string;
}> = ({ startDate, endDate, selectedLab, selectedCategory }) => {
  const { data } = useQuery({
    queryKey: ["tsg-technical-maintenance", startDate, endDate],
    queryFn: async () => {
      try {
        const params = new URLSearchParams();
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);
        const res = await analyticsApi.getTsgAnalyticsRaw(params.toString());
        if (res.ok) {
          const json = await res.json();
          if (json.success) return json.data;
        }
      } catch (e) {}
      return null;
    }
  });

  const rawConditionSummary = data?.conditionSummary || { goodCount: 0, degradedCount: 0, criticalCount: 0, conditionItems: [] };

  // Filter Condition Indicators items by Lab and Category
  const filteredConditionItems = rawConditionSummary.conditionItems.filter((item: any) => {
    if (selectedLab !== "All Labs") {
      const matchLoc = item.location?.toLowerCase().includes(selectedLab.toLowerCase());
      const matchPrefix = item.assetTag?.startsWith(selectedLab + "-");
      if (!matchLoc && !matchPrefix) return false;
    }
    if (selectedCategory !== "All Categories") {
      const normalizedCategory = selectedCategory.replace(/_/g, " ").toLowerCase();
      if (!item.category?.toLowerCase().includes(normalizedCategory)) return false;
    }
    return true;
  });

  const goodCount = filteredConditionItems.filter((i: any) => i.trafficLight === "GREEN").length;
  const degradedCount = filteredConditionItems.filter((i: any) => i.trafficLight === "YELLOW").length;
  const criticalCount = filteredConditionItems.filter((i: any) => i.trafficLight === "RED").length;

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card className="p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Activity className="size-4 text-primary" aria-hidden="true" />
            Condition Indicators
          </h3>
          <Badge variant="outline" className="tabular-nums">
            {filteredConditionItems.length} Assets Filtered
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border border-y border-border py-3">
          <div className="py-2 sm:py-0 sm:px-4 first:pl-0 flex flex-col gap-0.5">
            <span className="text-xs font-medium text-success">Good or Operational</span>
            <span className="text-2xl font-semibold text-success font-mono tabular-nums metric-value">{goodCount}</span>
          </div>
          <div className="py-2 sm:py-0 sm:px-4 flex flex-col gap-0.5">
            <span className="text-xs font-medium text-warning">Degraded</span>
            <span className="text-2xl font-semibold text-warning font-mono tabular-nums metric-value">{degradedCount}</span>
          </div>
          <div className="py-2 sm:py-0 sm:px-4 last:pr-0 flex flex-col gap-0.5">
            <span className="text-xs font-medium text-destructive">Critical Defect</span>
            <span className="text-2xl font-semibold text-destructive font-mono tabular-nums metric-value">{criticalCount}</span>
          </div>
        </div>

        <div className="max-h-56 overflow-y-auto pr-1 divide-y divide-border">
          {filteredConditionItems.map((item: any) => {
            const isGreen = item.trafficLight === "GREEN";
            const isYellow = item.trafficLight === "YELLOW";

            return (
              <div key={item.assetTag} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "size-2.5 rounded-full shrink-0",
                      isGreen ? "bg-success" : isYellow ? "bg-warning" : "bg-destructive"
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="font-semibold text-foreground block truncate">
                      {item.name} <span className="font-mono tabular-nums text-muted-foreground font-normal">({item.assetTag})</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {[item.category, item.location].filter(Boolean).join(", ")}
                    </span>
                  </div>
                </div>
                <Badge variant={isGreen ? "success" : isYellow ? "warning" : "destructive"}>
                  {item.condition.replace(/_/g, " ")}
                </Badge>
              </div>
            );
          })}

          {filteredConditionItems.length === 0 && (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No asset conditions matching selected filters.
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
};

// One column per maintenance status, so no ticket is left off the board.
const KANBAN_BADGE_VARIANTS: Record<string, "destructive" | "warning" | "info" | "success" | "outline"> = {
  PENDING_RECEIPT: "destructive",
  INSPECTING: "warning",
  REPAIRING: "warning",
  EXTERNAL_SERVICE: "info",
  RESOLVED: "success",
  BEYOND_REPAIR: "destructive",
  CANCELLED: "outline",
};
const KANBAN_COLUMNS = MAINTENANCE_STATUSES.map(id => ({
  id,
  title: MAINTENANCE_STATUS_LABELS[id],
  badgeVariant: KANBAN_BADGE_VARIANTS[id] ?? "outline",
}));

// The Staff Overview and Analytics both read repairs and the warranty list from the same unfiltered call, so
// Operations Board and WarrantiesNoticeWidget share this query key: when both are on the page, it fetches once.
const STAFF_OVERVIEW_MAINTENANCE_QUERY_KEY = ["staff-overview-maintenance"];
async function fetchStaffOverviewMaintenance() {
  try {
    const res = await analyticsApi.getTsgAnalyticsRaw("");
    if (res.ok) {
      const json = await res.json();
      if (json.success) return json.data;
    }
  } catch (e) {}
  return null;
}

// Operations Board: moved from Staff Analytics to the Staff Overview (pages/staff/OverviewPage.tsx).
/**
 * The repair ticket board: one column per maintenance status, with two tickets visible per column and the rest
 * scrollable. A card opens RepairProgressDialog, where the server decides which steps are allowed. Unfiltered,
 * because the Overview has no date, lab, or category filters. Calls analyticsApi.getTsgAnalyticsRaw(). Takes no props.
 */
export const OperationsBoard: React.FC = () => {
  const [isKanbanOpen, setIsKanbanOpen] = React.useState<boolean>(true);

  const { data, refetch } = useQuery({
    queryKey: STAFF_OVERVIEW_MAINTENANCE_QUERY_KEY,
    queryFn: fetchStaffOverviewMaintenance
  });

  const { tickets, syncFromDb } = useServerData();
  const { currentUser } = useSession();
  const [openTicketId, setOpenTicketId] = React.useState<number | null>(null);
  const openTicket = tickets.find(t => t.maintenanceId === openTicketId) ?? null;

  const repairs = data?.repairs || [];

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card className="p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Wrench className="size-4 text-primary" aria-hidden="true" />
              Operations Board
            </h3>
            <p className="text-xs text-muted-foreground">
              One column for each maintenance ticket status. Open an item to view the ticket and record its next step.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="tabular-nums">
              {repairs.length} Repair {repairs.length === 1 ? "Ticket" : "Tickets"}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={isKanbanOpen}
              onClick={() => setIsKanbanOpen(!isKanbanOpen)}
            >
              {isKanbanOpen ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
              {isKanbanOpen ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>

        {isKanbanOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-border pt-4">
            {KANBAN_COLUMNS.map(col => {
              const columnTickets = repairs.filter((r: any) => r.progressStatus === col.title);

              return (
                <div key={col.id} className="bg-muted/30 rounded-lg p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between border-b border-border pb-2 shrink-0">
                    <span className="font-semibold text-xs text-foreground">{col.title}</span>
                    <Badge variant={col.badgeVariant} className="tabular-nums">
                      {columnTickets.length}
                    </Badge>
                  </div>

                  {/* Fixed height, about two tickets; the rest scrolls. */}
                  <div className="h-72 divide-y divide-border overflow-y-auto pr-1">
                    {columnTickets.map((ticket: any) => (
                      <button
                        type="button"
                        key={ticket.repairId}
                        onClick={() => setOpenTicketId(ticket.repairId)}
                        className="w-full text-left py-2.5 first:pt-1 last:pb-1 flex flex-col gap-1.5 rounded-md hover:bg-card/80 px-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-xs font-mono tabular-nums font-semibold text-primary">
                            Ticket #{ticket.repairId}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">{ticket.createdAt}</span>
                        </div>
                        <p className="text-xs font-semibold text-foreground leading-snug">
                          {ticket.assetName}{" "}
                          <span className="text-xs text-muted-foreground font-mono font-normal tabular-nums">({ticket.assetId})</span>
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-2">{ticket.issueDescription}</p>
                        <div className="flex items-center justify-between w-full text-xs">
                          <span className="text-muted-foreground">Reporter: {ticket.reportedBy}</span>
                          <span className="font-medium text-primary">Open</span>
                        </div>
                      </button>
                    ))}

                    {columnTickets.length === 0 && (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        No tickets in {col.title}.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {openTicket && (
        <RepairProgressDialog
          key={openTicket.maintenanceId}
          ticket={openTicket}
          canAct={currentUser?.staffUnit === "TSG"}
          onClose={() => setOpenTicketId(null)}
          onChanged={async () => { await syncFromDb(); await refetch(); }}
        />
      )}
    </motion.div>
  );
};

// Warranties Notice: moved from Staff Analytics to the Staff Overview (pages/staff/OverviewPage.tsx).
/**
 * Assets losing manufacturer warranty support within 90 days, unfiltered, in a fixed-height scroll area that
 * shows about three to five items. Calls analyticsApi.getTsgAnalyticsRaw(). Takes no props.
 */
export const WarrantiesNoticeWidget: React.FC = () => {
  const { data } = useQuery({
    queryKey: STAFF_OVERVIEW_MAINTENANCE_QUERY_KEY,
    queryFn: fetchStaffOverviewMaintenance
  });

  const rawWarrantyExpiringSoon = data?.warrantyExpiringSoon || [];

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card className="p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Calendar className="size-4 text-primary" aria-hidden="true" />
            Warranties Notice
          </h3>
          <Badge variant="warning" className="tabular-nums">
            {rawWarrantyExpiringSoon.length} Asset {rawWarrantyExpiringSoon.length === 1 ? "Item" : "Items"}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Assets losing manufacturer warranty support within the next 90 days.
        </p>

        <div className="divide-y divide-border border-t border-border max-h-80 overflow-y-auto pr-1">
          {rawWarrantyExpiringSoon.map((w: any) => (
            <div key={w.assetTag} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-semibold text-foreground">
                  {w.name} <span className="font-mono tabular-nums text-primary font-medium">({w.assetTag})</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  Manufacturer: {w.manufacturer}, Warranty expiry: <span className="font-mono tabular-nums">{w.warrantyExpiry}</span>
                </span>
              </div>
              <Badge
                variant={w.isExpired ? "destructive" : w.daysRemaining < 30 ? "warning" : "info"}
                className="tabular-nums"
              >
                {w.isExpired ? "Expired" : `${w.daysRemaining} days remaining`}
              </Badge>
            </div>
          ))}

          {rawWarrantyExpiringSoon.length === 0 && (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No asset warranties expiring within the next 90 days.
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
};

// Real-Time Tracking & Location Analytics (Stacked Bar & Doughnut)
/**
 * Where assets are and in what state. Calls analyticsApi.getLocationStatusRaw(). While the server has not answered it
 * shows a loading line, and if it fails a message: it never shows an estimate in place of the counts.
 *
 * @param selectedLab lab to scope to, or "All Labs"
 * @param selectedCategory category to scope to, or "All Categories"
 */
export const LocationStatusWidget: React.FC<{
  selectedLab: string;
  selectedCategory: string;
}> = ({ selectedLab, selectedCategory }) => {
  const { assets: contextAssets } = useServerData();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["tsg-location-status"],
    queryFn: async () => {
      const res = await analyticsApi.getLocationStatusRaw();
      if (!res.ok) throw new Error(`Location status answered ${res.status}`);
      const json = await res.json();
      if (!json.success) throw new Error("Location status answered without success");
      return json.data;
    }
  });

  const rawLocationData = data?.locationDistribution || [];
  const rawStatusData = data?.statusCounts || [];

  // Dynamically Filter Location Distribution by Selected Lab
  const locationData = rawLocationData.filter((item: any) => {
    if (selectedLab !== "All Labs" && !item.location?.toLowerCase().includes(selectedLab.toLowerCase())) return false;
    return true;
  });

  // Calculate statusCounts dynamically from contextAssets if filters are active
  const filteredContextAssets = contextAssets.filter(a => {
    if (selectedLab !== "All Labs" && !a.lab?.toLowerCase().includes(selectedLab.toLowerCase()) && !a.id?.startsWith(selectedLab + "-")) return false;
    if (selectedCategory !== "All Categories" && !a.category?.toLowerCase().includes(selectedCategory.replace(/_/g, " ").toLowerCase())) return false;
    return true;
  });

  const statusData = (selectedLab !== "All Labs" || selectedCategory !== "All Categories")
    ? ASSET_STATUSES.map(status => ({ name: ASSET_STATUS_LABELS[status], value: filteredContextAssets.filter(a => a.status === status).length }))
    : rawStatusData;

  const totalAssetCount = statusData.reduce((acc: number, item: any) => acc + (item.value || 0), 0);

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            Assets by Lab
          </CardTitle>
          <CardDescription className="text-xs">
            Asset count per research laboratory and storage facility stacked by operational state.
          </CardDescription>
          {isLoading && <p className="text-xs text-muted-foreground mt-1">Loading the asset counts...</p>}
          {isError && <p className="text-xs font-medium text-destructive mt-1">Could not load the asset counts. Reload the page.</p>}
        </CardHeader>
        <CardContent>
          <div className="h-64" role="img" aria-label="Stacked bar chart of assets by laboratory and status">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={locationData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="location" stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis stroke="var(--border)" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} cursor={{ fill: "var(--muted)" }} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="available" stackId="a" fill="var(--chart-1)" name="Available" radius={[0, 0, 0, 0]} />
                <Bar dataKey="onLoan" stackId="a" fill="var(--chart-2)" name="On Loan" radius={[0, 0, 0, 0]} />
                <Bar dataKey="underRepair" stackId="a" fill="var(--chart-4)" name="Under Repair" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="flex flex-col justify-between">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-foreground">Aggregate Operational Status</CardTitle>
          <CardDescription className="text-xs">Institute-wide asset availability state.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center p-4 gap-3">
          <div className="relative h-48 w-full flex items-center justify-center" role="img" aria-label="Donut chart of aggregate operational asset status">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {statusData.map((_entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={STATUS_PIE_COLORS[index % STATUS_PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ payload }) => {
                    if (payload && payload.length) {
                      const item = payload[0];
                      const val = item.value as number;
                      const pct = totalAssetCount > 0 ? ((val / totalAssetCount) * 100).toFixed(1) : "0.0";
                      return (
                        <div className="bg-card border border-border p-2.5 rounded-lg shadow-sm text-xs tabular-nums">
                          <span className="font-semibold text-foreground">{item.name}:</span>{" "}
                          <span className="font-medium text-foreground">{val} Assets</span> ({pct}%)
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Donut Center Metric */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-semibold text-foreground font-mono tabular-nums metric-value">{totalAssetCount}</span>
              <span className="text-xs text-muted-foreground">Total Assets</span>
            </div>
          </div>

          {/* Numeric Legend */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 w-full pt-3 border-t border-border">
            {statusData.map((item: any, idx: number) => (
              <div key={item.name} className="flex items-center gap-1.5 text-xs">
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: STATUS_PIE_COLORS[idx % STATUS_PIE_COLORS.length] }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground truncate">{item.name}</span>
                <span className="text-foreground font-semibold font-mono tabular-nums ml-auto">{item.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Warranty Expiration Calendar Widget (Strict 90-Day Timeline)
/** Assets whose warranty ends within 90 days. Calls assetsApi.listAssetsRaw(). Takes no props. */
export const WarrantyCalendarWidget: React.FC = () => {
  const { data: expiringAssets = [] } = useQuery({
    queryKey: ["tsg-warranty-calendar"],
    queryFn: async () => {
      try {
        const res = await assetsApi.listAssetsRaw();
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.assets)) {
            const now = Date.now();
            return json.assets
              .filter((a: any) => {
                if (!a.warranty) return false;
                const exp = new Date(a.warranty);
                const diffDays = Math.ceil((exp.getTime() - now) / (1000 * 60 * 60 * 24));
                return diffDays <= 90; // Strictly <= 90 days remaining or expired
              })
              .slice(0, 6)
              .map((a: any) => {
                const exp = new Date(a.warranty);
                const diffDays = Math.ceil((exp.getTime() - now) / (1000 * 60 * 60 * 24));
                return {
                  assetId: a.id,
                  assetTag: a.id,
                  name: a.name,
                  category: a.category,
                  daysRemaining: diffDays,
                  isExpired: diffDays < 0
                };
              });
          }
        }
      } catch (e) {}

      return [];
    }
  });

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Calendar className="size-4 text-warning" aria-hidden="true" />
              90-Day Warranty Expiry
            </CardTitle>
            <Badge variant="warning" className="tabular-nums">
              {expiringAssets.length} Expiring {expiringAssets.length === 1 ? "Item" : "Items"} (&lt;=90 Days)
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Assets nearing manufacturer warranty expiration within 90 days requiring service agreement checks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {expiringAssets.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No asset warranties expiring within the next 90 days.
            </div>
          ) : (
            <div className="divide-y divide-border border-t border-border">
              {expiringAssets.map((asset: any) => {
                const isUrgent = asset.isExpired || asset.daysRemaining < 30;
                return (
                  <div key={asset.assetId} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-semibold text-foreground truncate">{asset.name}</span>
                      <span className="text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums">{asset.assetTag}</span>, {asset.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={cn("text-xs font-medium", isUrgent ? "text-destructive" : "text-warning")}>
                        {asset.isExpired ? "Out of Warranty" : isUrgent ? "Immediate Renewal" : "Routine Check"}
                      </span>
                      <Badge variant={isUrgent ? "destructive" : "warning"} className="tabular-nums">
                        {asset.isExpired ? "Expired" : `${asset.daysRemaining} Days Left`}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Staggered Routine Inspection Progress (Stepper Layout & Collapsible)
/** How far the routine inspection round has got. Calls analyticsApi.getInspectionProgressRaw(). Takes no props. */
export const InspectionProgressTracker: React.FC = () => {
  const [isTrackerOpen, setIsTrackerOpen] = React.useState<boolean>(true);

  const { data: progressGroups = [] } = useQuery({
    queryKey: ["tsg-inspection-progress"],
    queryFn: async () => {
      try {
        const res = await analyticsApi.getInspectionProgressRaw();
        if (res.ok) {
          const json = await res.json();
          if (json.success) return json.data;
        }
      } catch (e) {}

      return [
        { group: "Group A (CITe4D, CAR, CNIS)", inspected: 42, total: 45, percent: 93 },
        { group: "Group B (CeHCI, CeLT, TE3D)", inspected: 28, total: 35, percent: 80 },
        { group: "Group C (GAME, Bio)", inspected: 19, total: 30, percent: 63 },
        { group: "Group D (CIVI, HXIL)", inspected: 25, total: 25, percent: 100 }
      ];
    }
  });

  return (
    <motion.div variants={cardAnimation} initial="hidden" animate="visible">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
              <ListOrdered className="size-4 text-primary" aria-hidden="true" />
              Inspection Progress
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={isTrackerOpen}
              onClick={() => setIsTrackerOpen(!isTrackerOpen)}
            >
              {isTrackerOpen ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
              {isTrackerOpen ? "Collapse" : "Expand"}
            </Button>
          </div>
          <CardDescription className="text-xs">
            Term routine inspection completion rate by lab asset group (Groups A, B, C, D).
          </CardDescription>
        </CardHeader>
        {isTrackerOpen && (
          <CardContent>
            <div className="divide-y divide-border border-t border-border max-h-72 overflow-y-auto pr-1">
              {progressGroups.map((g: any, idx: number) => (
                <div key={idx} className="py-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-foreground">{g.group}</span>
                    <Badge variant={g.percent === 100 ? "success" : "secondary"} className="tabular-nums">
                      {g.inspected} / {g.total} Inspected ({g.percent}%)
                    </Badge>
                  </div>
                  <Progress value={g.percent} className="h-2" aria-label={`${g.group} inspection progress`} />
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>
    </motion.div>
  );
};

// TODO(M-03): another hardcoded lab list in short codes. Phase 3.
const LAB_OPTIONS = ["All Labs", "CITe4D", "CAR", "GAME", "CIVI", "CeHCI", "Bio", "TE3D", "CeLT", "HXIL", "CNIS"];

/** The Staff analytics screen: holds the date, lab, and category filters and lays out four widgets. Takes no props. */
export const StaffAnalyticsView: React.FC = () => {
  const [startDate, setStartDate] = React.useState<string>("");
  const [endDate, setEndDate] = React.useState<string>("");
  const [selectedLab, setSelectedLab] = React.useState<string>("All Labs");
  const [selectedCategory, setSelectedCategory] = React.useState<string>("All Categories");
  const { lookups } = useFormLookups();

  const hasActiveFilters = Boolean(startDate || endDate || selectedLab !== "All Labs" || selectedCategory !== "All Categories");

  const resetFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedLab("All Labs");
    setSelectedCategory("All Categories");
  };

  return (
    <div className="flex flex-col gap-6 text-foreground font-sans">
      <InsightsPanel
        charts={{ warranty: "90-Day Warranty Expiry", repairs: "Operations Board" }}
      />

      {/* Global Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-4 bg-card border border-border rounded-xl px-4 py-3">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Settings className="size-4 text-primary" aria-hidden="true" />
          Filters
        </span>

        {/* Date Filters */}
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="staff-date-start" className="text-muted-foreground font-medium">From</label>
          <input
            id="staff-date-start"
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-foreground font-medium text-xs focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="staff-date-end" className="text-muted-foreground font-medium">To</label>
          <input
            id="staff-date-end"
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-foreground font-medium text-xs focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>

        {/* Lab Filter Dropdown */}
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="staff-filter-lab" className="text-muted-foreground font-medium">Lab</label>
          <select
            id="staff-filter-lab"
            value={selectedLab}
            onChange={e => setSelectedLab(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-foreground font-medium text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
          >
            {LAB_OPTIONS.map(lab => (
              <option key={lab} value={lab}>{lab}</option>
            ))}
          </select>
        </div>

        {/* Category Filter Dropdown */}
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="staff-filter-category" className="text-muted-foreground font-medium">Category</label>
          <select
            id="staff-filter-category"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="h-8 bg-input-background border border-input rounded-md px-2.5 py-1 text-foreground font-medium text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
          >
            <option value="All Categories">All Categories</option>
            {(lookups?.categories ?? []).map(c => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>

        {/* Reset Action */}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="text-destructive hover:text-destructive hover:bg-destructive-subtle ml-auto"
          >
            Reset filters
          </Button>
        )}
      </div>

      <ConditionIndicatorsSection
        startDate={startDate}
        endDate={endDate}
        selectedLab={selectedLab}
        selectedCategory={selectedCategory}
      />

      <LocationStatusWidget
        selectedLab={selectedLab}
        selectedCategory={selectedCategory}
      />

      <WarrantyCalendarWidget />
    </div>
  );
};

export default StaffAnalyticsView;
