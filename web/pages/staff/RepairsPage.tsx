/**
 * Staff Repairs: the open maintenance tickets, with the steps TSG can make on each, and the closed ones.
 * Layer: page. Called by app/routes.tsx at /staff/repairs.
 * Calls: features/repairs/useRepairTickets.ts and RepairProgressDialog.tsx; state/session.tsx (only TSG makes the steps).
 * Used by: Staff repair handling.
 */
import { useState } from "react";
import type { Maintenance } from "@shared/types/maintenance";
import { AssetTagBadge, type SemanticBadgeVariant } from "@web/features/assets/assetBadges";
import { useRepairTickets } from "@web/features/repairs/useRepairTickets";
import { RepairProgressDialog } from "@web/features/repairs/RepairProgressDialog";
import { useSession } from "@web/state/session";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card } from "@web/components/ui/card";
import { Skeleton } from "@web/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { cn } from "@web/components/ui/utils";
import { CheckCircle, Wrench } from "lucide-react";

/** Semantic badge variant per maintenance ticket status. */
function repairStatusVariant(status: string): SemanticBadgeVariant {
  switch (status) {
    case "PENDING_RECEIPT":
    case "BEYOND_REPAIR":
      return "destructive";
    case "INSPECTING":
    case "REPAIRING":
      return "warning";
    case "EXTERNAL_SERVICE":
      return "info";
    case "RESOLVED":
      return "success";
    case "CANCELLED":
    default:
      return "secondary";
  }
}

/** A date-time as "Oct 9, 2026, 02:15 PM". */
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** The reporter's name, or "Not shown" for a Researcher who may not see it. */
const reporterName = (t: Maintenance) => ("hidden" in t.reportedBy ? "Not shown" : t.reportedBy.name);

/**
 * Lists the open tickets (waiting ones first) and the closed ones. A ticket opens in RepairProgressDialog, which has
 * the steps its status allows; a ticket waiting for receipt has a Receive button that opens the dialog on that step.
 * Takes no props.
 */
export function RepairsPage() {
  const { openTickets, closedTickets, pendingReceiptCount, loading, reload } = useRepairTickets();
  const { currentUser } = useSession();
  // The Secretary is on the Staff view too, but the server refuses her physical steps, so she only reads.
  const canAct = currentUser?.staffUnit === "TSG";
  const [selected, setSelected] = useState<{ ticket: Maintenance; mode: "view" | "receive" } | null>(null);

  const headers = (last: string) => ["Issue type", "Ticket ID", "Asset", "Reported by", "Reported at", "Status", last];

  return (
    <div className="flex flex-col gap-6">
      <div className="pb-4 border-b border-border">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">Repairs</h1>
        <p className="text-muted-foreground text-sm">Track physical equipment servicing and troubleshooting.</p>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Wrench className="size-5 text-destructive shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Open Repair Tickets</h2>
          {pendingReceiptCount > 0 && (
            <Badge variant="destructive" className="tabular-nums">
              {pendingReceiptCount} waiting for receipt
            </Badge>
          )}
        </div>

        {loading && openTickets.length === 0 ? (
          <Card className="p-5">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </Card>
        ) : openTickets.length > 0 ? (
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {headers("Actions").map(h => <TableHead key={h}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {openTickets.map(t => (
                  <TableRow key={t.maintenanceId} className={cn(t.status === "PENDING_RECEIPT" && "bg-warning-subtle/40")}>
                    <TableCell>
                      <Badge variant="warning">
                        {t.issueType?.name ?? t.typeLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium text-foreground">MNT-{t.maintenanceId}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 items-start">
                        <p className="text-sm font-medium text-foreground">{t.asset.name}</p>
                        <AssetTagBadge tag={t.asset.tag} />
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{reporterName(t)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">{when(t.reportedAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 items-start">
                        <Badge variant={repairStatusVariant(t.status)}>{t.statusLabel}</Badge>
                        {t.provider && <span className="text-xs text-muted-foreground">With {t.provider}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {canAct && t.status === "PENDING_RECEIPT" && (
                          <Button type="button" size="sm" onClick={() => setSelected({ ticket: t, mode: "receive" })}>
                            <CheckCircle className="size-4" aria-hidden="true" /> Receive
                          </Button>
                        )}
                        <Button type="button" size="sm" variant="outline" onClick={() => setSelected({ ticket: t, mode: "view" })}>
                          <Wrench className="size-4" aria-hidden="true" /> {canAct ? "Manage" : "View"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
            No open repair tickets.
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <CheckCircle className="size-5 text-success shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Closed Tickets</h2>
          <Badge variant="secondary" className="tabular-nums">
            {closedTickets.length} archived
          </Badge>
        </div>

        {closedTickets.length > 0 ? (
          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {headers("Details").map(h => <TableHead key={h}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {closedTickets.map(t => (
                  <TableRow key={t.maintenanceId}>
                    <TableCell>
                      <Badge variant="outline">
                        {t.issueType?.name ?? t.typeLabel}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium text-foreground">MNT-{t.maintenanceId}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 items-start">
                        <p className="text-sm font-medium text-foreground">{t.asset.name}</p>
                        <AssetTagBadge tag={t.asset.tag} />
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{reporterName(t)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">{when(t.reportedAt)}</TableCell>
                    <TableCell>
                      <Badge variant={repairStatusVariant(t.status)}>{t.statusLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button type="button" size="sm" variant="outline" onClick={() => setSelected({ ticket: t, mode: "view" })}>
                        <Wrench className="size-4" aria-hidden="true" /> View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
            No closed tickets yet.
          </div>
        )}
      </section>

      {selected && (
        <RepairProgressDialog
          key={`${selected.ticket.maintenanceId}-${selected.mode}`}
          ticket={selected.ticket}
          canAct={canAct}
          startMode={selected.mode}
          onClose={() => setSelected(null)}
          onChanged={reload}
        />
      )}
    </div>
  );
}
