/**
 * Lab Head screen tab: Equipment loan requests and out-on-loan custody tracking.
 * Layer: feature component. Called by pages/lab-head/LabHeadDashboard.tsx when activeTab === "custody".
 * Calls: api/loans.api.ts (listLabRequests, approveLoan, declineLoan), AccountabilityFormButton.tsx, loanStatusStyles.ts.
 * Used by: Lab Head to approve/decline loan requests for their lab and monitor equipment out on loan.
 */
import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  Calendar,
  MapPin,
  User,
  Search,
  RefreshCw,
} from "lucide-react";
import * as loansApi from "@web/api/loans.api";
import type { Loan } from "@shared/types/loans";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent } from "@web/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@web/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@web/components/ui/dialog";
import { Textarea } from "@web/components/ui/textarea";
import { Label } from "@web/components/ui/label";
import { cn } from "@web/components/ui/utils";
import { AccountabilityFormButton } from "@web/features/loans/AccountabilityFormButton";
import { loanCardAccentClass, loanStatusBadgeClass } from "@web/features/loans/loanStatusStyles";

interface LabHeadLoanRequestsProps {
  userLab: string;
}

/**
 * Renders the Lab Head Requests tab with two sub-views:
 * 1. Requests: Pending Approval requests waiting for decision.
 * 2. Out on Loan: Approved loans waiting for release, active loans, and requested returns.
 */
export function LabHeadLoanRequests({ userLab }: LabHeadLoanRequestsProps) {
  const [activeSubTab, setActiveSubTab] = useState<"requests" | "out">("requests");
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Modal states for decision
  const [decisionLoan, setDecisionLoan] = useState<Loan | null>(null);
  const [decisionType, setDecisionType] = useState<"approve" | "decline" | null>(null);
  const [decisionRemarks, setDecisionRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loansApi.listLabRequests();
      if (!res.success) {
        setError(res.error || "Failed to load lab loan requests.");
        return;
      }
      setLoans((res.loans as Loan[]) || []);
    } catch (err: any) {
      setError(err?.message || "Failed to connect to server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const pendingRequests = loans.filter((l) => l.status === "PENDING_APPROVAL");
  const outOnLoan = loans.filter(
    (l) =>
      l.status === "PENDING_RELEASE" ||
      l.status === "ON_LOAN" ||
      l.status === "RETURN_REQUESTED"
  );

  const openDecisionModal = (loan: Loan, type: "approve" | "decline") => {
    setDecisionLoan(loan);
    setDecisionType(type);
    setDecisionRemarks("");
    setDecisionError(null);
  };

  const closeDecisionModal = () => {
    setDecisionLoan(null);
    setDecisionType(null);
    setDecisionRemarks("");
    setDecisionError(null);
  };

  const handleSubmitDecision = async () => {
    if (!decisionLoan || !decisionType) return;
    if (decisionType === "decline" && !decisionRemarks.trim()) {
      setDecisionError("Remarks are required when declining a request.");
      return;
    }

    setSubmitting(true);
    setDecisionError(null);
    try {
      const res =
        decisionType === "approve"
          ? await loansApi.approveLoan(decisionLoan.loanId, decisionRemarks.trim() || undefined)
          : await loansApi.declineLoan(decisionLoan.loanId, decisionRemarks.trim());

      if (!res.success) {
        setDecisionError(res.error || `Failed to ${decisionType} loan.`);
        return;
      }

      closeDecisionModal();
      await fetchRequests();
    } catch (err: any) {
      setDecisionError(err?.message || `Failed to ${decisionType} loan.`);
    } finally {
      setSubmitting(false);
    }
  };

  const matchesSearch = (loan: Loan) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const tag = loan.asset.tag.toLowerCase();
    const name = loan.asset.name.toLowerCase();
    const borrowerName =
      loan.borrower && "name" in loan.borrower ? loan.borrower.name.toLowerCase() : "";
    return tag.includes(q) || name.includes(q) || borrowerName.includes(q);
  };

  const filteredPending = pendingRequests.filter(matchesSearch);
  const filteredOut = outOnLoan.filter(matchesSearch);

  const overdueCount = outOnLoan.filter((l) => l.isOverdue).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground">Requests</h1>
          <p className="text-muted-foreground text-sm">
            Loan requests for {userLab || "your lab"}. Approve or decline pending requests and monitor equipment out on loan.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchRequests} disabled={loading}>
          <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 flex flex-col gap-1">
            <p className="text-2xl font-semibold metric-value tabular-nums text-foreground">{pendingRequests.length}</p>
            <p className="text-xs text-muted-foreground">Waiting for approval</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex flex-col gap-1">
            <p className="text-2xl font-semibold metric-value tabular-nums text-foreground">{outOnLoan.length}</p>
            <p className="text-xs text-muted-foreground">Out on loan or releasing</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex flex-col gap-1">
            <p className={cn("text-2xl font-semibold metric-value tabular-nums", overdueCount > 0 ? "text-destructive" : "text-foreground")}>
              {overdueCount}
            </p>
            <p className="text-xs text-muted-foreground">Overdue items</p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Tab Switcher & Search */}
      <Tabs value={activeSubTab} onValueChange={(val) => setActiveSubTab(val as "requests" | "out")}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            {([
              ["requests", "Requests", pendingRequests.length],
              ["out", "Out on Loan", outOnLoan.length],
            ] as const).map(([value, label, count]) => (
              <TabsTrigger key={value} value={value}>
                <span>{label}</span>
                <Badge variant="secondary">{count}</Badge>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="relative w-full sm:w-64">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tag, name, borrower..."
              aria-label="Search loan requests"
              className="pl-9"
            />
          </div>
        </div>
      </Tabs>

      {/* Requests Sub-tab */}
      {activeSubTab === "requests" && (
        <div>
          {loading && loans.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading pending requests...</p>
          ) : filteredPending.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              No pending loan requests for {userLab || "your lab"}.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredPending.map((loan) => {
                const borrowerName =
                  loan.borrower && "name" in loan.borrower ? loan.borrower.name : "Borrower";
                const destLabCode = loan.destinationLab?.code ?? userLab;
                const destRoom = loan.destinationRoom ? ` (Room ${loan.destinationRoom})` : "";

                return (
                  <Card key={loan.loanId} className={cn("overflow-hidden", loanCardAccentClass(loan.status, loan.isOverdue))}>
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex-1 min-w-0 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold font-mono tabular-nums text-primary">LOAN-{loan.loanId}</span>
                            <Badge variant="outline" className={loanStatusBadgeClass(loan.status)}>
                              {loan.statusLabel}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">{loan.asset.name}</p>
                            <Badge variant="tag">{loan.asset.tag}</Badge>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs text-muted-foreground">
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <User className="size-3" aria-hidden="true" /> Borrower
                              </p>
                              <p className="font-semibold text-foreground">{borrowerName}</p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <MapPin className="size-3" aria-hidden="true" /> Destination
                              </p>
                              <p className="font-semibold text-foreground">
                                {destLabCode}
                                {destRoom}
                              </p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <Calendar className="size-3" aria-hidden="true" /> Return by
                              </p>
                              <p className="font-semibold tabular-nums text-foreground">{loan.returnBy}</p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground">
                                Requested on
                              </p>
                              <p className="font-medium tabular-nums text-foreground">
                                {loan.requestedAt ? new Date(loan.requestedAt).toLocaleDateString() : "N/A"}
                              </p>
                            </div>
                          </div>

                          <div className="bg-muted/40 rounded-lg p-3 text-xs">
                            <span className="font-semibold text-foreground">Purpose: </span>
                            <span className="text-muted-foreground">{loan.purpose || "Not specified"}</span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col gap-2 shrink-0">
                          <Button
                            size="sm"
                            onClick={() => openDecisionModal(loan, "approve")}
                          >
                            <CheckCircle className="size-4" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive/30 text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground"
                            onClick={() => openDecisionModal(loan, "decline")}
                          >
                            <XCircle className="size-4" aria-hidden="true" />
                            Decline
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Out on Loan Sub-tab */}
      {activeSubTab === "out" && (
        <div>
          {loading && loans.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading out-on-loan items...</p>
          ) : filteredOut.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              No assets currently out on loan from {userLab || "your lab"}.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredOut.map((loan) => {
                const borrowerName =
                  loan.borrower && "name" in loan.borrower ? loan.borrower.name : "Borrower";
                const isReleased = loan.status === "ON_LOAN" || loan.status === "RETURN_REQUESTED" || Boolean(loan.releasedAt);

                return (
                  <Card
                    key={loan.loanId}
                    className={cn("overflow-hidden", loanCardAccentClass(loan.status, loan.isOverdue))}
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex-1 min-w-0 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold font-mono tabular-nums text-primary">LOAN-{loan.loanId}</span>
                            <Badge variant="outline" className={loanStatusBadgeClass(loan.status)}>
                              {loan.statusLabel}
                            </Badge>
                            {loan.isOverdue && (
                              <Badge variant="destructive">
                                Overdue
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">{loan.asset.name}</p>
                            <Badge variant="tag">{loan.asset.tag}</Badge>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs text-muted-foreground">
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <User className="size-3" aria-hidden="true" /> Borrower
                              </p>
                              <p className="font-semibold text-foreground">{borrowerName}</p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <MapPin className="size-3" aria-hidden="true" /> Destination
                              </p>
                              <p className="font-semibold text-foreground">
                                {loan.destinationLab?.code ?? "N/A"}
                                {loan.destinationRoom ? ` (Room ${loan.destinationRoom})` : ""}
                              </p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                                <Calendar className="size-3" aria-hidden="true" /> Return by
                              </p>
                              <p className={cn("font-semibold tabular-nums", loan.isOverdue ? "text-destructive" : "text-foreground")}>
                                {loan.returnBy}
                              </p>
                            </div>
                            <div className="flex flex-col gap-1">
                              <p className="text-xs font-medium text-muted-foreground">
                                Released date
                              </p>
                              <p className="font-medium tabular-nums text-foreground">
                                {loan.releasedAt ? new Date(loan.releasedAt).toLocaleDateString() : "Pending handover"}
                              </p>
                            </div>
                          </div>

                          <div className="bg-muted/40 rounded-lg p-3 text-xs">
                            <span className="font-semibold text-foreground">Purpose: </span>
                            <span className="text-muted-foreground">{loan.purpose || "Not specified"}</span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col gap-2 shrink-0">
                          {isReleased ? (
                            <AccountabilityFormButton loanId={loan.loanId} />
                          ) : (
                            <span className="text-xs text-muted-foreground px-2 py-1">
                              Awaiting TSG release
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Decision Dialog (Approve / Decline) */}
      <Dialog open={Boolean(decisionLoan)} onOpenChange={(open) => { if (!open) closeDecisionModal(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decisionType === "approve" ? "Approve Loan Request" : "Decline Loan Request"}
            </DialogTitle>
            <DialogDescription>
              {decisionLoan && (
                <span>
                  {decisionLoan.asset.name} ({decisionLoan.asset.tag}) for{" "}
                  {decisionLoan.borrower && "name" in decisionLoan.borrower
                    ? decisionLoan.borrower.name
                    : "Borrower"}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-2">
            {decisionError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertDescription>{decisionError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="remarks">
                Decision remarks {decisionType === "decline" && <span className="text-destructive">*</span>}
              </Label>
              <Textarea
                id="remarks"
                value={decisionRemarks}
                onChange={(e) => setDecisionRemarks(e.target.value)}
                aria-invalid={Boolean(decisionError && decisionType === "decline" && !decisionRemarks.trim())}
                placeholder={
                  decisionType === "approve"
                    ? "Optional notes or conditions..."
                    : "State why this loan request is declined..."
                }
                rows={3}
              />
              {decisionType === "decline" && (
                <p className="text-xs text-muted-foreground">
                  A reason is required so the researcher knows why their request was declined.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeDecisionModal}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={decisionType === "decline" ? "destructive" : "default"}
              disabled={submitting}
              onClick={handleSubmitDecision}
            >
              {submitting
                ? "Submitting..."
                : decisionType === "approve"
                ? "Confirm Approval"
                : "Confirm Decline"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
