/**
 * Repair progress dialog: TSG moves a maintenance ticket through its allowed steps (receive the asset, start the work,
 * change the stage, complete, cancel), and anyone with the ticket sees its details and history.
 * Layer: feature component. Called by pages/staff/RepairsPage.tsx and features/analytics/staff/StaffAnalyticsView.tsx.
 * Calls: api/maintenance.api.ts (one function per step), features/inspections/InspectionFields.tsx.
 * Used by: Staff repair handling (TSG makes the steps; the Secretary only reads).
 */
import { useState } from "react";
import type { Maintenance } from "@shared/types/maintenance";
import * as maintenanceApi from "@web/api/maintenance.api";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Textarea } from "@web/components/ui/textarea";
import { Label } from "@web/components/ui/label";
import { EMPTY_INSPECTION, InspectionFields, toInspectionInput, type InspectionFieldsValue } from "@web/features/inspections/InspectionFields";

/** The step form the dialog shows. "view" is the ticket itself. */
type Mode = "view" | "receive" | "start" | "stage" | "complete" | "cancel";

const STAGE_LABELS = { REPAIRING: "Repairing (TSG repairs it)", EXTERNAL_SERVICE: "External Service (the warranty holder or a repair shop)" } as const;

const SELECT_CLASS = "flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

/** A date-time as "Oct 9, 2026, 02:15 PM". */
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Shows the ticket and, for TSG, the buttons for the steps its status allows. Each step is sent through its own api
 * function; a refusal shows the server's sentence and keeps the dialog open.
 *
 * @param ticket the ticket in the Maintenance shape
 * @param canAct true for TSG, which makes the physical steps; false shows the ticket read-only
 * @param startMode the step form to open first (the Receive button on the list opens straight to "receive")
 * @param onClose closes the dialog
 * @param onChanged called after a step was saved, so the page reloads the tickets and the assets
 */
export function RepairProgressDialog({ ticket, canAct, startMode = "view", onClose, onChanged }: {
  ticket: Maintenance;
  canAct: boolean;
  startMode?: Mode;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>(startMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [inspection, setInspection] = useState<InspectionFieldsValue>(EMPTY_INSPECTION);
  const [stage, setStage] = useState<"REPAIRING" | "EXTERNAL_SERVICE">("REPAIRING");
  const [provider, setProvider] = useState(ticket.provider ?? "");
  const [overrideReason, setOverrideReason] = useState("");
  const [outcome, setOutcome] = useState<"RESOLVED" | "BEYOND_REPAIR">("RESOLVED");
  const [remarks, setRemarks] = useState("");

  const status = ticket.status;
  const warrantyUntil = ticket.asset.warrantyExpiry;
  // The stage change goes to the other stage, so it has no stage select.
  const targetStage = mode === "stage" ? (status === "REPAIRING" ? "EXTERNAL_SERVICE" : "REPAIRING") : stage;

  const steps: { mode: Mode; label: string }[] = [];
  if (canAct) {
    if (status === "PENDING_RECEIPT") steps.push({ mode: "receive", label: "Receive Asset" }, { mode: "cancel", label: "Cancel Ticket" });
    if (status === "INSPECTING") steps.push({ mode: "start", label: "Start Work" }, { mode: "complete", label: "Complete" }, { mode: "cancel", label: "Cancel Ticket" });
    if (status === "REPAIRING" || status === "EXTERNAL_SERVICE") {
      steps.push({ mode: "stage", label: status === "REPAIRING" ? "Send to External Service" : "Return to Repairing" }, { mode: "complete", label: "Complete" });
    }
  }

  const open = (next: Mode) => { setError(null); setMode(next); };

  /** Sends the step for the current form; on success reloads the page's lists and closes. */
  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const id = ticket.maintenanceId;
      const stageBody = {
        stage: targetStage,
        provider: targetStage === "EXTERNAL_SERVICE" ? provider : null,
        warrantyOverrideReason: overrideReason.trim() || null,
      };
      const data =
        mode === "receive" ? await maintenanceApi.receiveTicket(id, { inspection: toInspectionInput(inspection) })
        : mode === "start" ? await maintenanceApi.startTicket(id, stageBody)
        : mode === "stage" ? await maintenanceApi.changeTicketStage(id, stageBody)
        : mode === "complete" ? await maintenanceApi.completeTicket(id, { outcome, resolutionRemarks: remarks, inspection: toInspectionInput(inspection) })
        : await maintenanceApi.cancelTicket(id, { remarks: remarks.trim() || null });
      if (!data.success) {
        setError(data.error || "The step could not be saved. Please try again.");
        return;
      }
      await onChanged();
      onClose();
    } catch (err: any) {
      setError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const needsProvider = (mode === "start" || mode === "stage") && targetStage === "EXTERNAL_SERVICE";
  const needsReason = (mode === "start" || mode === "stage") && targetStage === "REPAIRING" && ticket.underWarranty && !ticket.warrantyOverrideReason;
  const canSubmit =
    mode === "complete" ? remarks.trim().length > 0
    : needsProvider ? provider.trim().length > 0
    : needsReason ? overrideReason.trim().length > 0
    : true;

  const titles: Record<Mode, string> = {
    view: `MNT-${ticket.maintenanceId}: ${ticket.statusLabel}`,
    receive: "Receive Asset",
    start: "Start Work",
    stage: "Change Stage",
    complete: "Complete Work",
    cancel: "Cancel Ticket",
  };

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{titles[mode]}</DialogTitle>
          <DialogDescription>
            {ticket.asset.name} ({ticket.asset.tag})
          </DialogDescription>
        </DialogHeader>

        {mode === "view" ? (
          <div className="flex flex-col gap-4 py-1 text-xs">
            <div className="bg-muted/40 rounded-lg p-3.5 border border-border flex flex-col gap-1.5 text-muted-foreground">
              <p><span className="font-semibold text-foreground">Issue type:</span> {ticket.issueType?.name ?? "Not recorded"} ({ticket.typeLabel})</p>
              <p className="tabular-nums"><span className="font-semibold text-foreground">Reported by:</span> {"hidden" in ticket.reportedBy ? "Not shown" : ticket.reportedBy.name} on {when(ticket.reportedAt)}</p>
              {ticket.receivedAt && <p className="tabular-nums"><span className="font-semibold text-foreground">Received by TSG:</span> {when(ticket.receivedAt)}</p>}
              {warrantyUntil && (
                <p className={ticket.underWarranty ? "font-medium text-info-subtle-foreground tabular-nums" : "text-muted-foreground tabular-nums"}>
                  {ticket.underWarranty ? `Under warranty until ${warrantyUntil}` : `Warranty ended ${warrantyUntil}`}
                </p>
              )}
              {ticket.provider && <p><span className="font-semibold text-foreground">With:</span> {ticket.provider}</p>}
              {ticket.warrantyOverrideReason && <p><span className="font-semibold text-foreground">Why TSG repairs it under warranty:</span> {ticket.warrantyOverrideReason}</p>}
            </div>

            {ticket.issueType && status === "PENDING_RECEIPT" && (
              <p className="text-xs text-muted-foreground">Suggested first step: {ticket.issueType.suggestedAction}</p>
            )}

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">What was reported</span>
              <p className="text-sm text-foreground leading-relaxed">{ticket.issueDescription}</p>
            </div>

            {ticket.completedAt && (
              <div className="flex flex-col gap-1 pt-2 border-t border-border">
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {status === "CANCELLED" ? "Cancelled" : "Closed"} on {when(ticket.completedAt)}
                </span>
                {ticket.resolutionRemarks && (
                  <p className="text-sm text-foreground leading-relaxed">{ticket.resolutionRemarks}</p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-1">
            {mode === "receive" && (
              <>
                <p className="text-xs text-muted-foreground">
                  Check the asset as it arrives. If a borrower holds it, the loan ends and the asset stays with TSG.
                </p>
                <InspectionFields value={inspection} onChange={setInspection} heading="Condition on arrival" />
              </>
            )}

            {(mode === "start" || mode === "stage") && (
              <>
                {warrantyUntil && ticket.underWarranty && (
                  <Alert variant="info">
                    <AlertDescription className="text-xs tabular-nums">
                      Under warranty until {warrantyUntil}. Send it to the warranty holder, or explain why TSG repairs it.
                    </AlertDescription>
                  </Alert>
                )}
                {mode === "start" ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="repair-progress-stage" className="text-xs font-medium text-foreground">Stage</Label>
                    <select
                      id="repair-progress-stage"
                      value={stage}
                      onChange={e => setStage(e.target.value as "REPAIRING" | "EXTERNAL_SERVICE")}
                      className={SELECT_CLASS}
                    >
                      {(Object.keys(STAGE_LABELS) as (keyof typeof STAGE_LABELS)[]).map(s => (
                        <option key={s} value={s}>{STAGE_LABELS[s]}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-sm text-foreground">
                    Move this ticket to <span className="font-semibold">{STAGE_LABELS[targetStage]}</span>.
                  </p>
                )}
                {needsProvider && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="repair-progress-provider" className="text-xs font-medium text-foreground">Provider</Label>
                    <Input
                      id="repair-progress-provider"
                      value={provider}
                      onChange={e => setProvider(e.target.value)}
                      maxLength={255}
                      placeholder="The warranty holder or repair shop"
                    />
                  </div>
                )}
                {needsReason && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="repair-progress-override" className="text-xs font-medium text-foreground">
                      Why TSG repairs it under warranty
                    </Label>
                    <Textarea
                      id="repair-progress-override"
                      value={overrideReason}
                      onChange={e => setOverrideReason(e.target.value)}
                      rows={3}
                      className="text-sm resize-y"
                    />
                  </div>
                )}
              </>
            )}

            {mode === "complete" && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="repair-progress-outcome" className="text-xs font-medium text-foreground">Outcome</Label>
                  <select
                    id="repair-progress-outcome"
                    value={outcome}
                    onChange={e => setOutcome(e.target.value as "RESOLVED" | "BEYOND_REPAIR")}
                    className={SELECT_CLASS}
                  >
                    <option value="RESOLVED">Resolved (asset returns to Available at home lab)</option>
                    <option value="BEYOND_REPAIR">Beyond Repair (asset stays in Maintenance until retirement)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="repair-progress-remarks" className="text-xs font-medium text-foreground">What was done</Label>
                  <Textarea
                    id="repair-progress-remarks"
                    value={remarks}
                    onChange={e => setRemarks(e.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="For example: replaced the PSU, stress tested for 2 hours."
                    className="text-sm resize-y"
                  />
                </div>
                <InspectionFields value={inspection} onChange={setInspection} heading="Condition after work" />
              </>
            )}

            {mode === "cancel" && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="repair-progress-cancel-remarks" className="text-xs font-medium text-foreground">Remarks (optional)</Label>
                <Textarea
                  id="repair-progress-cancel-remarks"
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  className="text-sm resize-y"
                />
              </div>
            )}
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DialogFooter className="gap-2 flex-wrap">
          {mode === "view" ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={onClose}>Close</Button>
              {steps.map(s => (
                <Button
                  key={s.mode}
                  type="button"
                  size="sm"
                  variant={s.mode === "cancel" ? "outline" : "default"}
                  onClick={() => open(s.mode)}
                  className={s.mode === "cancel" ? "text-destructive border-destructive/30 hover:bg-destructive-subtle" : undefined}
                >
                  {s.label}
                </Button>
              ))}
            </>
          ) : (
            <>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => (startMode === "view" ? open("view") : onClose())}>
                Back
              </Button>
              <Button type="button" size="sm" disabled={saving || !canSubmit} onClick={submit}>
                {saving ? "Saving..." : titles[mode]}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
