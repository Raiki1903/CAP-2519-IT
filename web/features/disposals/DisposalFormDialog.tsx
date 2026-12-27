/**
 * Disposal request dialog: TSG ask the Director or the Secretary to approve the disposal of an asset.
 * Layer: feature component. Called by pages/staff/InventoryPage.tsx.
 * Calls: api/retirements.api.ts requestRetirement(), then state/serverData.tsx syncFromDb().
 * Used by: TSG disposal requests; the Director or the Secretary decides, and TSG then completes it.
 */
import { useState } from "react";
import { RETIREMENT_PATHWAYS, RETIREMENT_PATHWAY_LABELS } from "@shared/constants/retirementStatuses";
import * as retirementsApi from "@web/api/retirements.api";
import { useServerData } from "@web/state/serverData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";
import { Archive } from "lucide-react";

/**
 * Collects the reason and, if TSG already knows it, the pathway, and requests the disposal through
 * retirementsApi.requestRetirement(). The asset moves to Pending Retirement and stays there until it is decided and
 * completed. A refusal (an asset on loan, one in Maintenance that is not beyond repair, a second request) shows the
 * server's sentence and keeps the dialog open. The success screen shows the database id (`RET-<n>`).
 *
 * @param asset the asset to dispose of
 * @param onClose closes the dialog
 * @param onSubmitted optional, called after the request is saved
 */
export function DisposalFormDialog({ asset, onClose, onSubmitted }: { asset: any; onClose: () => void; onSubmitted?: () => void }) {
  const { syncFromDb } = useServerData();
  const [reason, setReason] = useState("");
  const [pathway, setPathway] = useState("");
  const [successId, setSuccessId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSave = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const data = await retirementsApi.requestRetirement(asset.id, { reason: reason.trim(), pathway: pathway || null });
      if (!data.success) {
        setSubmitError(data.error || "The retirement request could not be saved. Please try again.");
        return;
      }
      setSuccessId(`RET-${data.retirement.retirementId}`);
      syncFromDb();
      onSubmitted?.();
    } catch (err: any) {
      setSubmitError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={!!asset} onOpenChange={open => { if (!open && !successId) onClose(); }}>
      <DialogContent className="max-w-md">
        {successId ? (
          <div className="flex flex-col items-center text-center py-4 gap-4">
            <div className="size-12 bg-warning-subtle rounded-lg border border-warning/20 flex items-center justify-center text-warning">
              <Archive className="size-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-foreground">Retirement Request Submitted</h3>
              <p className="text-xs text-muted-foreground">
                Sent to the AdRIC Director and the Secretary for approval. The asset stays Pending Retirement until it is decided and you complete it.
              </p>
            </div>
            <div className="w-full bg-muted/40 rounded-lg p-3 border border-border text-left text-xs font-mono tabular-nums flex flex-col gap-1">
              <p><span className="font-semibold text-foreground">Asset ID:</span> {asset.id}</p>
              <p><span className="font-semibold text-foreground">Retirement ID:</span> {successId}</p>
              {pathway && <p><span className="font-semibold text-foreground">Pathway:</span> {RETIREMENT_PATHWAY_LABELS[pathway as keyof typeof RETIREMENT_PATHWAY_LABELS]}</p>}
            </div>
            <Button variant="outline" onClick={onClose} className="w-full">Close</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-foreground">Retire Asset</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Write why the asset is being retired. The Director or the Secretary approves or declines it; you complete it after approval.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3 py-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="disposal-asset-name" className="text-xs font-medium text-foreground">Asset ID and Name</Label>
                <Input id="disposal-asset-name" value={`${asset.id} - ${asset.name}`} disabled className="bg-muted text-xs font-medium" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="disposal-reason" className="text-xs font-medium text-foreground">Reason for retirement</Label>
                <textarea
                  id="disposal-reason"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Describe the breakdown, damage, or why repair is not practical."
                  className="w-full rounded-md border border-input bg-input-background px-3 py-2 text-xs text-foreground placeholder:text-placeholder focus-visible:outline-2 focus-visible:outline-ring resize-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="disposal-pathway" className="text-xs font-medium text-foreground">Pathway (optional)</Label>
                <select
                  id="disposal-pathway"
                  value={pathway}
                  onChange={e => setPathway(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <option value="">Not decided yet</option>
                  {RETIREMENT_PATHWAYS.map(p => <option key={p} value={p}>{RETIREMENT_PATHWAY_LABELS[p]}</option>)}
                </select>
              </div>
              {submitError && (
                <p role="alert" className="text-xs text-destructive-subtle-foreground bg-destructive-subtle border border-destructive/30 rounded-md px-3 py-2">
                  {submitError}
                </p>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={handleSave} disabled={submitting || !reason.trim()}>
                {submitting ? "Submitting..." : "Submit for Approval"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
