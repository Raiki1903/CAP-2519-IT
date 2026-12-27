/**
 * Return form: a Custodian asks to hand an asset back, and TSG record the return.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx (Custodian return request, Staff Record Return)
 * and pages/staff/ReturnsPage.tsx (Staff pending returns).
 * Calls: api/loans.api.ts requestReturn() and receiveLoan(), api/maintenance.api.ts reportIssue(),
 * features/lookups/useLookups.ts (the issue types), state/serverData.tsx syncFromDb().
 * Used by: Custodian return request, Staff return finalization, Staff Record Return.
 */
import { useState } from "react";
import { useSession } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import * as loansApi from "@web/api/loans.api";
import * as maintenanceApi from "@web/api/maintenance.api";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { CONDITION_PILL_CLASS, ConditionState } from "@web/features/assets/assetBadges";
import { ArrowLeft, CheckCircle, CornerUpLeft, Loader2, Wrench } from "lucide-react";
import type { AssetDetail } from "@web/features/assets/AssetDetailModal";
import type { Loan } from "@shared/types/loans";
import { ASSET_CONDITIONS, ASSET_CONDITION_LABELS, type AssetCondition } from "@shared/enums/assetCondition";
import { Alert, AlertDescription, AlertTitle } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Textarea } from "@web/components/ui/textarea";
import { Label } from "@web/components/ui/label";
import { Badge } from "@web/components/ui/badge";
import { Separator } from "@web/components/ui/separator";
import { Switch } from "@web/components/ui/switch";
import { cn } from "@web/components/ui/utils";

interface Props {
  asset: AssetDetail;
  /** The loan Staff are receiving, from the Pending Returns row clicked. None from the asset modal: the form finds it. */
  loan?: Loan;
  onBack: () => void;
  onClose: () => void;
}

const SELECT_CLASS = "flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

/**
 * Does one of two things, by role.
 * - Custodian: asks to return the asset (loansApi.requestReturn) with the turn-in comments as the remarks and, if
 *   "flag for repair" is on, reports an issue (the picked issue type and the comments) through maintenanceApi.reportIssue(). The request is saved on the server,
 *   so TSG see it on any computer.
 * - Staff (TSG): records the condition and calls loansApi.receiveLoan(), which closes the loan as Returned with a Return
 *   inspection and puts the asset back to Available. The success screen shows the loan's reference. From the asset
 *   modal (Record Return) no loan is passed in, so the form finds the asset's open loan first.
 *
 * If the server refuses or cannot be reached, the form stays open with the reason in red. A Custodian's request is kept
 * even if its repair ticket fails; the success screen then says so in a warning alert.
 *
 * @param asset the asset being returned
 * @param loan the Pending Returns loan being received, if any
 * @param onBack returns to the asset detail view
 * @param onClose closes the modal from the success screen
 */
export function ReturnForm({ asset, loan, onBack, onClose }: Props) {
  const { role } = useSession();
  const { syncFromDb } = useServerData();

  const [returnDate, setReturnDate] = useState(new Date().toISOString().split("T")[0]);
  const [condition, setCondition] = useState("");
  const [inspection, setInspection] = useState(""); // Custodian turn-in comments OR Staff notes
  const [clearanceIssued, setClearance] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [flagForRepair, setFlagForRepair] = useState(false);
  const { lookups } = useFormLookups();
  const [repairIssueTypeId, setRepairIssueTypeId] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [dbReferenceNumber, setDbReferenceNumber] = useState<string | null>(null);

  const isCustodian = role === "Custodian";
  // A flagged repair needs an issue type and a text, because the ticket is filed from the comments.
  const canSubmit = isCustodian
    ? !flagForRepair || (repairIssueTypeId !== null && inspection.trim().length > 0)
    : (!!returnDate && !!condition);

  // The open loan on this asset: the one passed in, or the first match in the caller's list (a Custodian's own loans,
  // or TSG's On Loan and Return Requested loans, which also holds walk-in returns).
  const findLoan = async (): Promise<Loan | null> => {
    if (loan) return loan;
    const data = isCustodian ? await loansApi.listMyLoans() : await loansApi.listLoansByStatus(["RETURN_REQUESTED", "ON_LOAN"]);
    if (!data.success) throw new Error(data.error || "The loan could not be loaded.");
    const open = isCustodian ? ["ON_LOAN"] : ["RETURN_REQUESTED", "ON_LOAN"];
    return (data.loans as Loan[]).find(l => l.asset.tag === asset.id && open.includes(l.status)) ?? null;
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    setRepairError(null);

    // Nothing is shown as done until the server has accepted the step.
    try {
      const found = await findLoan();
      if (!found) {
        setSubmitError(isCustodian
          ? "This asset is not out on loan to you."
          : "This asset has no open loan, so there is nothing to receive.");
        setSubmitting(false);
        return;
      }

      if (isCustodian) {
        const data = await loansApi.requestReturn(found.loanId, inspection);
        if (!data.success) {
          setSubmitError(data.error ? `The return request was not sent: ${data.error}` : "The return request was not sent. Please try again.");
          setSubmitting(false);
          return;
        }
      } else {
        const data = await loansApi.receiveLoan(found.loanId, {
          inspection: { condition, remarks: inspection || null },
        });
        if (!data.success) {
          setSubmitError(data.error ? `The return was not recorded: ${data.error}` : "The return was not recorded. Please try again.");
          // The lists reload after a refusal too: for an asset that is no longer out, they show it back in the pool.
          syncFromDb();
          setSubmitting(false);
          return;
        }
        setDbReferenceNumber(`LOAN-${data.loan.loanId}`);
      }
    } catch (err: any) {
      setSubmitError(`${isCustodian ? "The return request was not sent" : "The return was not recorded"}: ${err.message || "the server could not be reached"}. Please try again.`);
      setSubmitting(false);
      return;
    }

    // Custodian flagged the device as needing repair on turn-in: log it to the same repair queue RepairForm
    // writes to, so it shows up on the Staff Repairs page.
    if (isCustodian && flagForRepair) {
      try {
        const data = await maintenanceApi.reportIssue(asset.id, {
          issueTypeId: repairIssueTypeId!,
          issueDescription: inspection.trim(),
        });
        if (!data.success) {
          setRepairError(data.error || "Failed to log repair request to the database.");
        }
      } catch (err: any) {
        setRepairError(err.message || "Failed to reach the server.");
      }
    }

    syncFromDb();
    setSubmitting(false);
    setSubmitted(true);
  };

  // The server makes the CLR- number when it records the return, so there is none to show before. (issue #59)
  const displayCertId = dbReferenceNumber ?? "Assigned on finalize";

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="size-12 rounded-xl bg-success-subtle text-success-subtle-foreground flex items-center justify-center">
          <CheckCircle className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">
            {isCustodian ? "Return Initiated" : "Return Recorded"}
          </h3>
          <p className="text-sm text-muted-foreground">
            {isCustodian
              ? "Return request submitted. Hand over the physical device to Staff."
              : "Asset return has been finalized and status set back to Available."}
          </p>
        </div>

        {isCustodian && repairError && (
          <Alert variant="warning" className="text-left">
            <AlertDescription className="text-xs">
              Return request sent, but the repair ticket could not reach the database: {repairError}
            </AlertDescription>
          </Alert>
        )}

        <div className="w-full rounded-lg bg-muted/40 border border-border p-4 text-left flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Asset</span>
            <span className="text-sm font-medium text-foreground">{asset.name} ({asset.id})</span>
          </div>
          {!isCustodian && (
            <>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Return date</span>
                <span className="text-sm font-medium text-foreground tabular-nums">{returnDate}</span>
              </div>
              <div className="flex flex-col gap-1 items-start">
                <span className="text-xs text-muted-foreground">Condition</span>
                <ConditionState value={condition} />
              </div>
              {clearanceIssued && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Clearance certificate</span>
                  <span className="text-sm font-semibold text-primary font-mono tabular-nums">{displayCertId}</span>
                </div>
              )}
              <div className="pt-1">
                <Badge variant={clearanceIssued ? "success" : "warning"}>
                  {clearanceIssued ? "Clearance Issued" : "Pending Clearance Review"}
                </Badge>
              </div>
            </>
          )}
          {isCustodian && (
            <div className="flex flex-col gap-1 items-start">
              <span className="text-xs text-muted-foreground">Turn-in comments</span>
              <p className="text-sm text-foreground">{inspection || "No comments."}</p>
              {flagForRepair && (
                <Badge variant="warning" className="mt-1">Repair Ticket Logged</Badge>
              )}
            </div>
          )}
        </div>

        <Button type="button" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-lg bg-secondary text-primary flex items-center justify-center shrink-0">
          <CornerUpLeft className="size-4" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <p className="text-sm font-semibold text-foreground">Asset Return</p>
          <p className="text-xs text-muted-foreground">
            {isCustodian
              ? "Initiate a property turn-in request"
              : "Record return inspection and close the loan"}
          </p>
        </div>
      </div>

      <Separator />

      {/* Pending return info for Staff */}
      {!isCustodian && loan?.status === "RETURN_REQUESTED" && (
        <Alert variant="info">
          <AlertTitle className="text-xs font-semibold">Custodian Turn-in Comments</AlertTitle>
          <AlertDescription className="flex flex-col gap-1 text-xs">
            {loan.returnRequestedAt && (
              <p className="tabular-nums">
                <span className="font-medium">Requested on:</span> {new Date(loan.returnRequestedAt).toLocaleDateString("en-CA")}
              </p>
            )}
            <p>{loan.remarks || "No comments."}</p>
          </AlertDescription>
        </Alert>
      )}

      {/* Asset Tag */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="return-form-tag" className="text-xs font-medium text-foreground">Asset Tag</Label>
        <Input id="return-form-tag" value={asset.id} disabled className="font-mono bg-muted text-muted-foreground tabular-nums" />
      </div>

      {/* Responsible Person */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="return-form-custodian" className="text-xs font-medium text-foreground">Responsible Custodian</Label>
        <Input
          id="return-form-custodian"
          value={asset.custodian ?? "None"}
          disabled
          className="bg-muted text-muted-foreground"
        />
      </div>

      {/* Return Date (Staff; the Custodian's request is dated by the server) */}
      {!isCustodian && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="return-form-date" className="text-xs font-medium text-foreground">Return Date</Label>
          <Input
            id="return-form-date"
            type="date"
            value={returnDate}
            onChange={e => setReturnDate(e.target.value)}
            className="tabular-nums"
          />
        </div>
      )}

      {/* Role-Based Forms Partitioning */}
      {isCustodian ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="return-form-custodian-notes" className="text-xs font-medium text-foreground">
              Custodian Turn-In Comments
            </Label>
            <Textarea
              id="return-form-custodian-notes"
              value={inspection}
              onChange={e => setInspection(e.target.value)}
              rows={3}
              maxLength={255}
              placeholder="List accessories returned, state of the device, or turn-in notes..."
              className="text-sm resize-y"
            />
          </div>

          <div className="rounded-lg bg-warning-subtle border border-warning/30 p-3.5 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <Label htmlFor="return-form-flag-repair" className="text-sm font-semibold text-foreground flex items-center gap-1.5 cursor-pointer">
                <Wrench className="size-4 text-warning shrink-0" aria-hidden="true" />
                <span>Flag for Repair Assessment</span>
              </Label>
              <p className="text-xs text-muted-foreground">
                Notifies Staff the device needs inspection and logs an issue using the comments above.
              </p>
            </div>
            <Switch
              id="return-form-flag-repair"
              checked={flagForRepair}
              onCheckedChange={setFlagForRepair}
            />
          </div>

          {flagForRepair && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="return-form-issue-type" className="text-xs font-medium text-foreground">Issue Type</Label>
              <select
                id="return-form-issue-type"
                value={repairIssueTypeId ?? ""}
                onChange={e => setRepairIssueTypeId(e.target.value ? Number(e.target.value) : null)}
                disabled={!lookups}
                className={SELECT_CLASS}
              >
                <option value="">{lookups ? "Pick an issue type" : "Loading..."}</option>
                {(lookups?.issueTypes ?? []).map(t => (
                  <option key={t.issueTypeId} value={t.issueTypeId}>{t.name}</option>
                ))}
              </select>
              {lookups?.issueTypes.find(t => t.issueTypeId === repairIssueTypeId) && (
                <Alert variant="success" className="py-2.5">
                  <AlertDescription className="text-xs">
                    <span className="font-semibold">Suggested first step:</span>{" "}
                    {lookups.issueTypes.find(t => t.issueTypeId === repairIssueTypeId)!.suggestedAction}
                  </AlertDescription>
                </Alert>
              )}
              {inspection.trim().length === 0 && (
                <p className="text-xs text-warning-subtle-foreground">
                  Write the comments above: they describe the issue.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Condition on Return */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-foreground" id="return-condition-label">Condition on Return</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-labelledby="return-condition-label">
              {ASSET_CONDITIONS.map(c => {
                const selected = condition === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setCondition(c)}
                    className={cn(
                      "min-h-10 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
                      selected
                        ? CONDITION_PILL_CLASS[c] ?? "border-primary bg-secondary text-secondary-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {selected && <CheckCircle className="size-3.5 shrink-0" aria-hidden="true" />}
                    <span>{ASSET_CONDITION_LABELS[c as AssetCondition] ?? c.replace(/_/g, " ")}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Staff inspection result */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="return-form-staff-notes" className="text-xs font-medium text-foreground">
              Staff Inspection Notes
            </Label>
            <Textarea
              id="return-form-staff-notes"
              value={inspection}
              onChange={e => setInspection(e.target.value)}
              rows={3}
              placeholder="Physical condition observations, test results, or issues noted during return inspection..."
              className="text-sm resize-y"
            />
          </div>

          {/* Clearance Issued Toggle */}
          <div className="rounded-lg bg-muted/40 border border-border p-3.5 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <Label htmlFor="return-form-clearance" className="text-sm font-semibold text-foreground cursor-pointer">
                Clearance Issued
              </Label>
              <p className="text-xs text-muted-foreground">
                Confirm there are no outstanding holds or encumbrances.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={cn("text-xs font-medium", clearanceIssued ? "text-muted-foreground" : "text-foreground")}>No</span>
              <Switch
                id="return-form-clearance"
                checked={clearanceIssued}
                onCheckedChange={setClearance}
              />
              <span className={cn("text-xs font-medium", clearanceIssued ? "text-foreground" : "text-muted-foreground")}>Yes</span>
            </div>
          </div>

          {/* Clearance Certificate ID: conditional reveal */}
          {clearanceIssued && (
            <div className="flex flex-col gap-1.5 rounded-lg border border-success/30 bg-success-subtle p-3.5">
              <Label htmlFor="return-form-cert-id" className="text-xs font-medium text-success-subtle-foreground">
                Clearance Certificate ID (Auto-generated)
              </Label>
              <Input
                id="return-form-cert-id"
                value={displayCertId}
                disabled
                className="font-mono font-medium text-primary bg-card border-success/30 tabular-nums"
              />
              <p className="text-xs text-success-subtle-foreground">
                The server assigns this reference when the return is finalized.
              </p>
            </div>
          )}
        </>
      )}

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
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />{" "}
              {isCustodian ? "Submitting..." : "Finalizing..."}
            </>
          ) : (
            <>
              <CornerUpLeft className="size-4" aria-hidden="true" />{" "}
              {isCustodian ? "Submit Return Request" : "Finalize Return"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
