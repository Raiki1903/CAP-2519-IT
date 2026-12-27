/**
 * Report an issue form, shown to the holder of an asset (or a Lab Head) from the asset detail modal.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx.
 * Calls: api/maintenance.api.ts reportIssue(), features/lookups/useLookups.ts (the issue types), then state/serverData.tsx
 * syncFromDb().
 * Used by: Researcher and Lab Head issue reports (TSG receives the asset and handles the ticket).
 */
import { useState, useRef } from "react";
import { useServerData } from "@web/state/serverData";
import { useFormLookups } from "@web/features/lookups/useLookups";
import * as maintenanceApi from "@web/api/maintenance.api";
import { ArrowLeft, CheckCircle, Loader2, Wrench } from "lucide-react";
import type { AssetDetail } from "@web/features/assets/AssetDetailModal";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Textarea } from "@web/components/ui/textarea";
import { Label } from "@web/components/ui/label";
import { Badge } from "@web/components/ui/badge";
import { Separator } from "@web/components/ui/separator";

interface Props {
  asset: AssetDetail;
  onBack: () => void;
  onClose: () => void;
}

const SELECT_CLASS = "flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

/**
 * Collects an issue type and a description and files a ticket through maintenanceApi.reportIssue(). The issue type's
 * suggested action shows under the select. The success screen appears only when the server accepted the ticket; a
 * refusal shows the server's sentence and keeps the form open.
 *
 * @param asset the asset with the fault; the ticket is filed under the signed-in person
 * @param onBack returns to the asset detail view
 * @param onClose closes the modal from the success screen
 */
export function RepairForm({ asset, onBack, onClose }: Props) {
  const { syncFromDb } = useServerData();
  const { lookups, failed } = useFormLookups();
  const [issueTypeId, setIssueTypeId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const issueTypes = lookups?.issueTypes ?? [];
  const chosen = issueTypes.find(t => t.issueTypeId === issueTypeId) ?? null;
  const canSubmit = chosen !== null && description.trim().length > 0;

  const handleSubmit = async () => {
    if (!canSubmit || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const data = await maintenanceApi.reportIssue(asset.id, { issueTypeId: chosen!.issueTypeId, issueDescription: description.trim() });
      if (!data.success) {
        setSubmitError(data.error || "The issue could not be reported. Please try again.");
        return;
      }
      setSubmitted(`MNT-${data.maintenance.maintenanceId}`);
      // Reload the shared lists so the bell and the Staff screens see the new ticket.
      syncFromDb();
    } catch (err: any) {
      setSubmitError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="size-12 rounded-xl bg-warning-subtle text-warning-subtle-foreground flex items-center justify-center">
          <Wrench className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">Issue Reported</h3>
          <p className="text-sm text-muted-foreground">
            TSG will receive the asset and check it. Until then the asset stays with you.
          </p>
        </div>
        <div className="w-full rounded-lg bg-muted/40 border border-border p-4 text-left flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Ticket</span>
            <span className="text-sm font-semibold text-primary font-mono tabular-nums">{submitted}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Asset</span>
            <span className="text-sm font-medium text-foreground">{asset.name} ({asset.id})</span>
          </div>
          <div className="flex flex-col gap-1 items-start">
            <span className="text-xs text-muted-foreground">Issue type</span>
            <Badge variant="warning">{chosen?.name}</Badge>
          </div>
        </div>
        <Button type="button" size="sm" onClick={onClose}>
          <CheckCircle className="size-4" aria-hidden="true" /> Close
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-lg bg-warning-subtle text-warning-subtle-foreground flex items-center justify-center shrink-0">
          <Wrench className="size-4" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-foreground">Report an Issue</p>
          <p className="text-xs text-muted-foreground">The asset stays with you until TSG receives it.</p>
        </div>
      </div>

      <Separator />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="repair-form-tag" className="text-xs font-medium text-foreground">Asset Tag</Label>
        <Input id="repair-form-tag" value={asset.id} disabled className="font-mono bg-muted text-muted-foreground tabular-nums" />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="repair-form-issue-type" className="text-xs font-medium text-foreground">Issue Type</Label>
        <select
          id="repair-form-issue-type"
          value={issueTypeId ?? ""}
          onChange={e => setIssueTypeId(e.target.value ? Number(e.target.value) : null)}
          disabled={!lookups}
          className={SELECT_CLASS}
        >
          <option value="">{lookups ? "Pick an issue type" : failed ? "The issue types could not be loaded" : "Loading..."}</option>
          {issueTypes.map(t => <option key={t.issueTypeId} value={t.issueTypeId}>{t.name}</option>)}
        </select>
        {chosen && (
          <Alert variant="success" className="py-2.5">
            <AlertDescription className="text-xs">
              <span className="font-semibold">Suggested first step:</span> {chosen.suggestedAction}
            </AlertDescription>
          </Alert>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="repair-form-description" className="text-xs font-medium text-foreground">
          Describe the Issue
        </Label>
        <Textarea
          id="repair-form-description"
          value={description}
          onChange={e => setDescription(e.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="What happens, and when did it start? Include error messages or visible damage."
          className="text-sm resize-y"
        />
      </div>

      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <Separator />

      <div className="flex items-center gap-2.5">
        <Button type="button" variant="outline" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Button>
        <Button
          type="button"
          className="flex-1"
          disabled={!canSubmit || submitting}
          onClick={handleSubmit}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Sending...
            </>
          ) : (
            <>
              <Wrench className="size-4" aria-hidden="true" /> Report Issue
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
