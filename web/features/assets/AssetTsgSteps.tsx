/**
 * TSG asset steps in the asset modal: mark an asset missing, mark a Missing asset found, and complete an approved retirement.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx, for a TSG account only.
 * Calls: api/assets.api.ts markMissing() and markFound(), features/inspections/InspectionFields.tsx,
 * features/disposals/CompleteDisposalDialog.tsx, state/serverData.tsx (the disposal list, syncFromDb).
 * Used by: TSG, on the asset it opened.
 */
import { useState } from "react";
import * as assetsApi from "@web/api/assets.api";
import { useServerData } from "@web/state/serverData";
import { CompleteDisposalDialog } from "@web/features/disposals/CompleteDisposalDialog";
import { EMPTY_INSPECTION, InspectionFields, toInspectionInput, type InspectionFieldsValue } from "@web/features/inspections/InspectionFields";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Label } from "@web/components/ui/label";
import { Textarea } from "@web/components/ui/textarea";
import { Search, PackageX, Trash2 } from "lucide-react";

/**
 * Shows the step the asset's status allows. Available or On Loan: Mark Missing, with the reason (a held loan ends by
 * loss). Missing: Mark Found, with a Recovery inspection. Pending Retirement: the Complete Retirement button once the
 * retirement is Approved, else a note that it waits for a decision. Any other status shows nothing. A refusal shows the
 * server's sentence.
 *
 * @param asset the asset (its tag and status)
 */
export function AssetTsgSteps({ asset }: { asset: { id: string; status: string } }) {
  const { retirements, syncFromDb } = useServerData();
  const [open, setOpen] = useState<"missing" | "found" | "complete" | null>(null);
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [inspection, setInspection] = useState<InspectionFieldsValue>(EMPTY_INSPECTION);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disposal = retirements.find(r => r.asset.tag === asset.id && (r.status === "PENDING" || r.status === "APPROVED"));

  const save = async (step: "missing" | "found") => {
    setSaving(true);
    setError(null);
    try {
      const data = step === "missing"
        ? await assetsApi.markMissing(asset.id, reason.trim())
        : await assetsApi.markFound(asset.id, { inspection: toInspectionInput(inspection), remarks: remarks.trim() || null });
      if (!data.success) {
        setError(data.error || "The step could not be saved. Please try again.");
        return;
      }
      setOpen(null);
      setReason("");
      setRemarks("");
      setInspection(EMPTY_INSPECTION);
      await syncFromDb();
    } catch (err: any) {
      setError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (asset.status === "PENDING_RETIREMENT") {
    return (
      <div className="mt-2">
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            {disposal?.status === "APPROVED" ? (
              <>
                <span>
                  <span className="font-mono font-semibold">RET-{disposal.retirementId}</span> was approved. Complete it once the asset has left.
                </span>
                <Button type="button" size="sm" variant="destructive" onClick={() => setOpen("complete")}>
                  <Trash2 className="size-4" aria-hidden="true" /> Complete Retirement
                </Button>
              </>
            ) : (
              <span>
                {disposal
                  ? `RET-${disposal.retirementId} is waiting for the Director or the Secretary to decide it.`
                  : "A retirement is waiting for a decision."}
              </span>
            )}
          </AlertDescription>
        </Alert>
        {open === "complete" && disposal && (
          <CompleteDisposalDialog retirement={disposal} onClose={() => setOpen(null)} onDone={syncFromDb} />
        )}
      </div>
    );
  }

  if (asset.status !== "AVAILABLE" && asset.status !== "ON_LOAN" && asset.status !== "MISSING") return null;

  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/30 p-3 text-xs flex flex-col gap-3">
      {asset.status === "MISSING" ? (
        open === "found" ? (
          <div className="flex flex-col gap-3">
            <InspectionFields value={inspection} onChange={setInspection} heading="Condition when found" />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tsg-found-remarks" className="text-xs font-medium text-foreground">
                Where it was found (optional)
              </Label>
              <Textarea
                id="tsg-found-remarks"
                value={remarks}
                onChange={e => setRemarks(e.target.value)}
                rows={2}
                maxLength={255}
                className="text-sm resize-y"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground">This asset is marked Missing.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => { setOpen("found"); setError(null); }}>
              <Search className="size-4" aria-hidden="true" /> Mark Found
            </Button>
          </div>
        )
      ) : open === "missing" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tsg-missing-reason" className="text-xs font-medium text-foreground">
            Why is it missing?
          </Label>
          <Textarea
            id="tsg-missing-reason"
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={2}
            maxLength={255}
            placeholder="For example: not returned after the event, not in the stock room."
            className="text-sm resize-y"
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">Cannot be found? A loan the borrower holds ends as lost.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-destructive border-destructive/30 hover:bg-destructive-subtle"
            onClick={() => { setOpen("missing"); setError(null); }}
          >
            <PackageX className="size-4" aria-hidden="true" /> Mark Missing
          </Button>
        </div>
      )}

      {open && open !== "complete" && (
        <div className="flex items-center justify-end gap-2">
          <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => { setOpen(null); setError(null); }}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={saving || (open === "missing" && !reason.trim())}
            onClick={() => save(open)}
          >
            {saving ? "Saving..." : open === "missing" ? "Mark Missing" : "Mark Found"}
          </Button>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
