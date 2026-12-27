/**
 * Inspection log: the table of saved condition reports, with a dialog to read one.
 * Layer: feature component. Called by pages/staff/InspectionsPage.tsx.
 * Calls nothing: the reports come in as a prop (useInspectionReports on the page).
 * Used by: Staff inspection review.
 */
import { useState } from "react";
import { AssetTagBadge, conditionBadgeVariant } from "@web/features/assets/assetBadges";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card } from "@web/components/ui/card";
import { Separator } from "@web/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { ClipboardCheck, Eye } from "lucide-react";

// Database condition names to the labels the finalize dialog offers, so a report
// reads the same in the log as when it was filed.
const REPORT_CONDITION_LABEL: Record<string, string> = {
  PERFECT: "Perfect",
  OPERATIONAL: "Operational",
  MINOR_DRIFT: "Minor Drift",
  DEGRADED: "Degraded Performance",
  CRITICAL_DEFECT: "Critical Defect",
};

/**
 * Lists every report from asset_inspections, newest first, whoever filed it (custodian or Staff) and
 * from whichever machine. View Report opens the remarks and photo. (F-28)
 *
 * @param dbReports the reports from GET /api/inspections/log
 */
export function InspectionLog({ dbReports }: { dbReports: any[] }) {
  const [selectedInspection, setSelectedInspection] = useState<any | null>(null);

  // The log shows the reports saved in asset_inspections, newest first, whoever filed
  // them and from whichever browser. The database stores no cycle type, so the
  // log has no cycle column. (F-28, issue #34)
  const reportLog = dbReports.map(r => ({
    id: `RPT-${r.reportId}`,
    assetId: r.assetId,
    assetName: r.assetName,
    reportedBy: r.reportedBy,
    conditionKey: r.reportCondition,
    status: REPORT_CONDITION_LABEL[r.reportCondition] || r.reportCondition,
    description: r.reportRemarks || "",
    images: r.reportImg ? [r.reportImg] : [],
    submittedAt: r.reportDate,
  }));

  return (
    <>
      {reportLog.length > 0 ? (
        <section className="mt-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <ClipboardCheck className="size-5 text-primary shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">Inspection Report Log</h2>
            <Badge variant="secondary">
              {reportLog.length} {reportLog.length === 1 ? "report" : "reports"}
            </Badge>
          </div>

          <Card className="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  {["Report ID", "Asset", "Reported by", "Condition", "Date submitted", "Actions"].map(h => (
                    <TableHead key={h}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportLog.map(rep => (
                  <TableRow key={rep.id}>
                    <TableCell className="font-mono text-xs font-medium text-foreground">{rep.id}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 items-start">
                        <p className="text-sm font-medium text-foreground">{rep.assetName}</p>
                        <AssetTagBadge tag={rep.assetId} />
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{rep.reportedBy}</TableCell>
                    <TableCell>
                      <Badge variant={conditionBadgeVariant(rep.conditionKey)}>
                        {rep.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">{rep.submittedAt}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedInspection(rep)}
                      >
                        <Eye className="size-4" aria-hidden="true" /> View Report
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      ) : (
        <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl mt-6">
          No inspection reports have been saved yet.
        </div>
      )}

      <Dialog open={!!selectedInspection} onOpenChange={(open) => !open && setSelectedInspection(null)}>
        {selectedInspection && (
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Inspection Report Details</DialogTitle>
              <DialogDescription>Condition report saved in the inspection records.</DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-1">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 px-4 py-3 rounded-lg border border-border">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Report reference</span>
                  <span className="text-sm font-semibold text-primary font-mono tabular-nums">{selectedInspection.id}</span>
                </div>
                <Badge variant={conditionBadgeVariant(selectedInspection.conditionKey)}>
                  {selectedInspection.status}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Asset</span>
                  <span className="font-semibold text-foreground break-words">{selectedInspection.assetName}</span>
                  <AssetTagBadge tag={selectedInspection.assetId} />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">Reported by</span>
                  <span className="font-medium text-foreground">{selectedInspection.reportedBy}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{selectedInspection.submittedAt}</span>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Condition remarks</span>
                <p className="text-sm text-foreground leading-relaxed">
                  {selectedInspection.description || "No remarks provided."}
                </p>
              </div>

              {selectedInspection.images && selectedInspection.images.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Uploaded verification photos</span>
                  <div className="flex gap-2 flex-wrap">
                    {selectedInspection.images.map((img: string, i: number) => (
                      <div key={i} className="border border-border rounded-lg overflow-hidden max-w-full">
                        <img src={img} alt="Inspection asset" className="max-h-64 object-contain rounded-lg" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSelectedInspection(null)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
