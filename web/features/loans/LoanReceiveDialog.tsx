/**
 * Loan return receive dialog for TSG staff.
 * Layer: feature component. Called by LoansPage.
 * Calls: api/loans.api.ts receiveLoan(), useFormLookups, InspectionStep.
 * Used by: TSG loan return inspection and damage reporting.
 */
import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@web/components/ui/dialog";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";
import { Switch } from "@web/components/ui/switch";
import { Textarea } from "@web/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@web/components/ui/select";
import { InspectionStep, type InspectionStepValue } from "@web/features/inspections/InspectionStep";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { receiveLoan } from "@web/api/loans.api";
import type { Loan } from "@shared/types/loans";

/** Props for LoanReceiveDialog. */
export interface LoanReceiveDialogProps {
  loan: Loan | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (resultMessage: string) => void;
}

/**
 * Handles receiving returned equipment, tag verification, return inspection,
 * and routing to Maintenance if damage is recorded.
 */
export function LoanReceiveDialog({
  loan,
  open,
  onOpenChange,
  onSuccess,
}: LoanReceiveDialogProps) {
  const { lookups } = useFormLookups();
  const [tagInput, setTagInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [hasDamage, setHasDamage] = useState(false);
  const [issueTypeId, setIssueTypeId] = useState<number | null>(null);
  const [issueDescription, setIssueDescription] = useState("");

  const [inspection, setInspection] = useState<InspectionStepValue>({
    condition: "OPERATIONAL",
    healthScore: 80,
    missingAccessories: "",
    remarks: "",
  });

  useEffect(() => {
    if (open) {
      setTagInput("");
      setErrorMessage(null);
      setSubmitting(false);
      setHasDamage(false);
      setIssueTypeId(lookups?.issueTypes?.[0]?.issueTypeId ?? null);
      setIssueDescription("");
      setInspection({
        condition: "OPERATIONAL",
        healthScore: 80,
        missingAccessories: "",
        remarks: "",
      });
    }
  }, [open, loan, lookups]);

  if (!loan) return null;

  const borrowerName = loan.borrower && "name" in loan.borrower ? loan.borrower.name : "Researcher";
  const tagMatches = tagInput.trim().toUpperCase() === loan.asset.tag.trim().toUpperCase();

  const selectedIssueType = lookups?.issueTypes?.find((it) => it.issueTypeId === issueTypeId);

  const isFormValid =
    tagMatches &&
    (!hasDamage || (Boolean(issueTypeId) && issueDescription.trim().length > 0));

  const handleReceive = async () => {
    if (!isFormValid) return;
    setSubmitting(true);
    setErrorMessage(null);

    const payload = {
      inspection: {
        condition: inspection.condition,
        healthScore: inspection.healthScore,
        missingAccessories: inspection.missingAccessories || null,
        remarks: inspection.remarks || null,
        metrics: inspection.metrics,
      },
      returnDamage:
        hasDamage && issueTypeId
          ? {
              issueTypeId,
              issueDescription: issueDescription.trim(),
            }
          : null,
    };

    try {
      const res = await receiveLoan(loan.loanId, payload);

      if (!res.success) {
        setErrorMessage(res.error || "Failed to receive the returned asset.");
        setSubmitting(false);
        return;
      }

      const destinationMessage = hasDamage
        ? "Asset received with damage and sent to Repairs."
        : `Asset received and returned to ${loan.destinationLab?.code ?? "home lab"}.`;

      onSuccess(destinationMessage);
      onOpenChange(false);
    } catch (err: any) {
      setErrorMessage(err?.message || "An unexpected error occurred during return receipt.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="tabular-nums">
            Receive Returned Asset: {loan.asset.tag}
          </DialogTitle>
          <DialogDescription>
            Verify the tag, inspect the asset condition, and file damage reports if required.
          </DialogDescription>
        </DialogHeader>

        {/* Loan Details */}
        <div className="bg-muted/40 border border-border rounded-lg p-3 text-sm flex flex-col gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <span className="text-muted-foreground">Asset:</span>{" "}
              <span className="font-semibold text-foreground">{loan.asset.name}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Borrower:</span>{" "}
              <span className="font-semibold text-foreground">{borrowerName}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Scheduled return:</span>{" "}
              <span className="font-semibold text-foreground tabular-nums">{loan.returnBy}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Loan status:</span>{" "}
              <span className="font-semibold text-foreground">{loan.statusLabel}</span>
            </div>
          </div>
          {loan.remarks && (
            <div className="pt-1">
              <span className="text-muted-foreground">Borrower return note:</span>{" "}
              <span className="text-foreground">{loan.remarks}</span>
            </div>
          )}
        </div>

        {/* Tag confirmation step */}
        <div className="flex flex-col gap-2 pt-2">
          <Label htmlFor="receive-tag-confirm">
            Confirm asset tag <span className="text-destructive">*</span>
          </Label>
          <Input
            id="receive-tag-confirm"
            type="text"
            placeholder={`Type "${loan.asset.tag}" to confirm`}
            value={tagInput}
            aria-invalid={Boolean(tagInput && !tagMatches)}
            onChange={(e) => setTagInput(e.target.value)}
          />
        </div>

        {/* Inspection Form */}
        <div className="pt-3 border-t border-border">
          <p className="text-sm font-semibold text-foreground mb-3">Return inspection</p>
          <InspectionStep
            value={inspection}
            onChange={setInspection}
            disabled={submitting}
          />
        </div>

        {/* Damage Found Toggle */}
        <div className="pt-3 border-t border-border flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label className="cursor-pointer" htmlFor="damage-toggle">
                Damage found
              </Label>
              <p className="text-xs text-muted-foreground">
                Turn on to open a repair ticket and transfer the asset to Maintenance.
              </p>
            </div>
            <Switch
              id="damage-toggle"
              checked={hasDamage}
              onCheckedChange={setHasDamage}
              disabled={submitting}
            />
          </div>

          {hasDamage && (
            <div className="bg-destructive-subtle/40 border border-destructive/25 rounded-lg p-3 flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="receive-issue-type">
                  Issue type <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={issueTypeId ? String(issueTypeId) : ""}
                  onValueChange={(v) => setIssueTypeId(parseInt(v, 10) || null)}
                >
                  <SelectTrigger id="receive-issue-type">
                    <SelectValue placeholder="Select an issue type" />
                  </SelectTrigger>
                  <SelectContent>
                    {(lookups?.issueTypes ?? []).map((it) => (
                      <SelectItem key={it.issueTypeId} value={String(it.issueTypeId)}>
                        {it.name} - suggested action: {it.suggestedAction}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedIssueType && (
                  <p className="text-xs text-muted-foreground">
                    Action: {selectedIssueType.suggestedAction}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="receive-issue-desc">
                  Damage description <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="receive-issue-desc"
                  rows={2}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe the defect, damage, or operational failure found during return..."
                />
              </div>
            </div>
          )}
        </div>

        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleReceive}
            disabled={!isFormValid || submitting}
          >
            {submitting ? "Receiving..." : "Confirm Receipt"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
