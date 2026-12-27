/**
 * Borrow request form shown to a Custodian from the asset detail modal.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx.
 * Calls: api/loans.api.ts requestLoan(), then state/serverData.tsx syncFromDb(); state/session.tsx (the borrower's labs).
 * Used by: Custodian borrow request (the Head of the asset's lab decides it).
 */
import { useState } from "react";
import { useSession } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertCircle, ArrowLeft, CheckCircle, User, MapPin, Calendar, FileText, ChevronRight, Bookmark,
} from "lucide-react";
import type { AssetDetail } from "@web/features/assets/AssetDetailModal";
import * as loansApi from "@web/api/loans.api";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@web/components/ui/select";
import { Badge } from "@web/components/ui/badge";
import { Separator } from "@web/components/ui/separator";
import { cn } from "@web/components/ui/utils";

/** Today as yyyy-mm-dd in the browser's time zone. toISOString() would give the UTC date, a day early before 8 AM in Manila. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

type PipelineStatus = "pending" | "active" | "done";

interface PipelineStep {
  label: string;
  sublabel: string;
  status: PipelineStatus;
}

function ApprovalPipeline({ steps }: { steps: PipelineStep[] }) {
  return (
    <div className="w-full">
      <p className="text-xs font-medium text-muted-foreground mb-3 text-center">
        Approval steps
      </p>
      <div className="flex items-start">
        {steps.map((step, i) => (
          <div key={step.label} className="flex items-start flex-1">
            <div className="flex flex-col items-center flex-1">
              <div className={cn(
                "size-8 rounded-lg border-2 flex items-center justify-center text-xs font-semibold tabular-nums shrink-0",
                step.status === "done" ? "border-primary bg-primary text-primary-foreground" :
                  step.status === "active" ? "border-primary bg-card text-primary" :
                    "border-border bg-muted/40 text-muted-foreground",
              )}>
                {step.status === "done" ? <CheckCircle className="size-4" aria-hidden="true" /> : i + 1}
              </div>
              <div className="text-center mt-2 px-1">
                <p className={cn(
                  "text-xs font-semibold leading-tight",
                  step.status === "pending" ? "text-muted-foreground" : "text-foreground",
                )}>{step.label}</p>
                <p className="text-xs text-muted-foreground leading-tight mt-1">{step.sublabel}</p>
              </div>
            </div>
            {i < steps.length - 1 && (
              <div className="shrink-0 mt-3 mx-1 w-6 flex items-center">
                <div className={cn("h-0.5 flex-1", step.status === "done" ? "bg-primary" : "bg-border")} />
                <ChevronRight className={cn("size-3 -ml-1", step.status === "done" ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface Props {
  asset: AssetDetail;
  onBack: () => void;
  onClose: () => void;
}

/**
 * Collects the destination lab (one of the borrower's own labs), an optional room, purpose, and return-by date, then
 * submits a loan request through loansApi.requestLoan(). The borrower is the logged-in user, shown read-only: the
 * server takes it from the session (issue #32). A refusal (for example a loan already waiting on the asset, H-05)
 * shows the server's sentence under the form. The reference on the success screen is the new loan's id.
 *
 * @param asset the asset being requested, for the tag and the header
 * @param onBack returns to the asset detail view
 * @param onClose closes the modal from the success screen
 */
export function LoanForm({ asset, onBack, onClose }: Props) {
  const { currentUser } = useSession();
  const { syncFromDb } = useServerData();
  const borrower = currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : "";
  // Only the borrower's own labs can be the destination; the server refuses any other.
  const myLabs = currentUser?.labs ?? [];
  const [selectedLabId, setSelectedLabId] = useState<number | null>(myLabs[0]?.centerId ?? null);
  const [room, setRoom] = useState("");
  const [purpose, setPurpose] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [refId, setRefId] = useState("");

  const pipelineSteps: PipelineStep[] = [
    { label: "Request Sent", sublabel: "By you", status: submitted ? "done" : "active" },
    { label: "Lab Head Approval", sublabel: "Approve or decline", status: submitted ? "active" : "pending" },
    { label: "Collect the Asset", sublabel: "After approval, get it from the lab", status: "pending" },
  ];

  const today = localToday();
  // The picker's min stops a click on a past day, but a typed date still gets through, so it is checked here too.
  const dueDateInPast = !!dueDate && dueDate < today;
  const canSubmit = selectedLabId !== null && purpose && dueDate && !dueDateInPast;

  const handleSubmit = async () => {
    if (!canSubmit || selectedLabId === null) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await loansApi.requestLoan(asset.id, {
        destinationCenterId: selectedLabId,
        destinationRoom: room.trim() || null,
        returnBy: dueDate,
        purpose,
      });
      if (!result.success) {
        throw new Error(result.error || "Loan request failed");
      }

      setRefId(`LOAN-${result.loan.loanId}`);
      syncFromDb();
      setSubmitted(true);
    } catch (err: any) {
      console.error("Loan request failed:", err);
      setSubmitError(err.message || "Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {submitted ? (
        <motion.div
          key="success"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col items-center gap-4 py-8 text-center"
        >
          <div className="size-16 rounded-xl bg-secondary flex items-center justify-center">
            <CheckCircle className="size-8 text-primary" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-semibold text-foreground">
              Loan Request Sent
            </h3>
            <p className="text-sm text-muted-foreground">
              Your request went to the Lab Head for approval.
            </p>
          </div>
          <div className="w-full rounded-xl bg-muted/40 border border-border p-4 text-left flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">Loan reference</p>
            <p className="text-sm font-semibold text-primary font-mono tabular-nums">{refId}</p>
            <p className="text-xs text-muted-foreground">{asset.name} for {borrower}</p>
          </div>
          <ApprovalPipeline steps={pipelineSteps} />
          <Button onClick={onClose} className="mt-2">
            Close
          </Button>
        </motion.div>
      ) : (
        <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
          <div className="flex items-center gap-2 mb-4">
            <Button
              variant="ghost"
              size="icon"
              className="text-primary hover:bg-secondary"
              onClick={onBack}
              aria-label="Back to asset details"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Button>
            <div>
              <h3 className="font-semibold text-foreground text-base leading-none">
                Request a Loan
              </h3>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3 mb-5 flex items-start gap-3">
            <div className="size-8 rounded-lg bg-secondary flex items-center justify-center text-primary shrink-0">
              <Bookmark className="size-4" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground line-clamp-1">{asset.name}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="tag">{asset.id}</Badge>
                <span className="tabular-nums">Serial: {asset.serial || "N/A"}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-borrower" className="text-xs font-medium text-muted-foreground">
                <User className="size-4" aria-hidden="true" /> Borrower (you)
              </Label>
              <Input
                id="loan-borrower"
                value={borrower}
                readOnly
                aria-readonly="true"
                className="bg-muted/40 text-muted-foreground cursor-default"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-lab" className="text-xs font-medium text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" /> Research lab destination
              </Label>
              <Select
                value={selectedLabId !== null ? String(selectedLabId) : ""}
                onValueChange={v => setSelectedLabId(Number(v))}
                disabled={myLabs.length === 0}
              >
                <SelectTrigger id="loan-lab">
                  <SelectValue placeholder="Select a lab" />
                </SelectTrigger>
                {/* z-[60]: this list opens over AssetDetailModal, whose card is at z-index 51. */}
                <SelectContent className="z-[60]">
                  {myLabs.map(l => (
                    <SelectItem key={l.centerId} value={String(l.centerId)}>{l.code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {myLabs.length === 0 && <p className="text-xs text-destructive">You are not in any lab yet, so you cannot request a loan.</p>}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-room" className="text-xs font-medium text-muted-foreground">
                <MapPin className="size-4" aria-hidden="true" /> Room (optional)
              </Label>
              <Input
                id="loan-room"
                value={room}
                maxLength={100}
                onChange={e => setRoom(e.target.value)}
                placeholder="e.g. Room 301"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-purpose" className="text-xs font-medium text-muted-foreground">
                <FileText className="size-4" aria-hidden="true" /> Purpose or project details
              </Label>
              <Input
                id="loan-purpose"
                value={purpose}
                onChange={e => setPurpose(e.target.value)}
                placeholder="e.g. Thesis data collection, Deep Learning model testing"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-return-by" className="text-xs font-medium text-muted-foreground">
                <Calendar className="size-4" aria-hidden="true" /> Return by
              </Label>
              <Input
                id="loan-return-by"
                type="date"
                value={dueDate}
                min={today}
                aria-invalid={dueDateInPast}
                onChange={e => setDueDate(e.target.value)}
              />
              {dueDateInPast && (
                <p className="text-xs text-destructive">The return-by date cannot be in the past.</p>
              )}
            </div>

            <Separator />

            {submitError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={onBack} disabled={submitting}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit || submitting}
              >
                {submitting ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}