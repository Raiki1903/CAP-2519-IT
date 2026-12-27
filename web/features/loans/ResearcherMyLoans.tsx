/**
 * Researcher screen: My Loans tracking active borrowings, pending requests, and loan history.
 * Layer: feature component. Called by pages/custodian/CustodianPortal.tsx when activeTab === "myassets".
 * Calls: api/loans.api.ts (listMyLoans, cancelLoan, requestReturn), features/assets/AssetDetailModal.tsx (report an issue),
 * AccountabilityFormButton.tsx, loanStatusStyles.ts, state/serverData.tsx (assets).
 * Used by: Researchers/Custodians to cancel requests, request returns, report an issue, and view their Accountability Forms.
 */
import { useState, useEffect, useCallback } from "react";
import {
  RotateCcw,
  Ban,
  AlertTriangle,
  AlertCircle,
  Calendar,
  MapPin,
  Search,
  Wrench,
  RefreshCw,
} from "lucide-react";
import * as loansApi from "@web/api/loans.api";
import type { Loan } from "@shared/types/loans";
import { AssetDetailModal } from "@web/features/assets/AssetDetailModal";
import { useServerData } from "@web/state/serverData";
import { Alert, AlertDescription, AlertTitle } from "@web/components/ui/alert";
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

/**
 * Researcher My Loans component. Displays loans grouped by status:
 * 1. Waiting: Pending Approval and Pending Release. Supports Cancel action.
 * 2. Out: On Loan and Return Requested. Supports Ask to return, Report an issue, and Accountability Form view.
 * 3. History: Returned, Declined, Cancelled, and the loans ended by maintenance or by loss.
 */
export function ResearcherMyLoans() {
  const { assets } = useServerData();
  const [activeTab, setActiveTab] = useState<"waiting" | "out" | "history">("out");
  // The tag of the asset whose detail is open. The detail's Request Repair opens the report form.
  const [detailTag, setDetailTag] = useState<string | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Cancel dialog state
  const [cancelTarget, setCancelTarget] = useState<Loan | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Return request dialog state
  const [returnTarget, setReturnTarget] = useState<Loan | null>(null);
  const [returnRemarks, setReturnRemarks] = useState("");
  const [requestingReturn, setRequestingReturn] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  const fetchMyLoans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loansApi.listMyLoans();
      if (!res.success) {
        setError(res.error || "Failed to load your loans.");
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
    fetchMyLoans();
  }, [fetchMyLoans]);

  const waitingLoans = loans.filter(
    (l) => l.status === "PENDING_APPROVAL" || l.status === "PENDING_RELEASE"
  );
  const outLoans = loans.filter(
    (l) => l.status === "ON_LOAN" || l.status === "RETURN_REQUESTED"
  );
  const historyLoans = loans.filter(
    (l) => l.status === "RETURNED" || l.status === "DECLINED" || l.status === "CANCELLED" || l.status === "ENDED_BY_MAINTENANCE" || l.status === "ENDED_BY_LOSS"
  );

  const matchesSearch = (loan: Loan) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const tag = loan.asset.tag.toLowerCase();
    const name = loan.asset.name.toLowerCase();
    const dest = loan.destinationLab?.code.toLowerCase() || "";
    return tag.includes(q) || name.includes(q) || dest.includes(q);
  };

  const filteredWaiting = waitingLoans.filter(matchesSearch);
  const filteredOut = outLoans.filter(matchesSearch);
  const filteredHistory = historyLoans.filter(matchesSearch);

  const overdueCount = outLoans.filter((l) => l.isOverdue).length;

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await loansApi.cancelLoan(cancelTarget.loanId);
      if (!res.success) {
        setCancelError(res.error || "Failed to cancel loan request.");
        return;
      }
      setCancelTarget(null);
      await fetchMyLoans();
    } catch (err: any) {
      setCancelError(err?.message || "Failed to cancel loan request.");
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmReturnRequest = async () => {
    if (!returnTarget) return;
    if (returnRemarks.length > 255) {
      setReturnError("Remarks cannot exceed 255 characters.");
      return;
    }
    setRequestingReturn(true);
    setReturnError(null);
    try {
      const res = await loansApi.requestReturn(returnTarget.loanId, returnRemarks.trim() || undefined);
      if (!res.success) {
        setReturnError(res.error || "Failed to submit return request.");
        return;
      }
      setReturnTarget(null);
      setReturnRemarks("");
      await fetchMyLoans();
    } catch (err: any) {
      setReturnError(err?.message || "Failed to submit return request.");
    } finally {
      setRequestingReturn(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground">My Loans</h1>
          <p className="text-muted-foreground text-sm">
            Assets you have borrowed, requests awaiting processing, and your past borrowing history.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchMyLoans} disabled={loading}>
          <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4 flex flex-col gap-1">
            <p className="text-2xl font-semibold metric-value tabular-nums text-foreground">{outLoans.length}</p>
            <p className="text-xs text-muted-foreground">Assets in custody</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 flex flex-col gap-1">
            <p className="text-2xl font-semibold metric-value tabular-nums text-foreground">{waitingLoans.length}</p>
            <p className="text-xs text-muted-foreground">Requests waiting</p>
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

      {overdueCount > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" aria-hidden="true" />
          <AlertTitle>Overdue return</AlertTitle>
          <AlertDescription className="tabular-nums">
            You have {overdueCount} overdue borrowed asset(s). Please return them to TSG immediately to prevent clearance delays.
          </AlertDescription>
        </Alert>
      )}

      {/* Navigation tabs & Search */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as "waiting" | "out" | "history")}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            {([
              ["out", "Out", outLoans.length],
              ["waiting", "Waiting", waitingLoans.length],
              ["history", "History", historyLoans.length],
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
              placeholder="Search by tag, name, or lab..."
              aria-label="Search your loans"
              className="pl-9"
            />
          </div>
        </div>
      </Tabs>

      {/* Out on Loan Section */}
      {activeTab === "out" && (
        <div>
          {loading && loans.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading borrowed assets...</p>
          ) : filteredOut.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              You do not have any borrowed assets currently in your custody.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredOut.map((loan) => (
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

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-muted-foreground">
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
                              Handed over on
                            </p>
                            <p className="font-medium tabular-nums text-foreground">
                              {loan.releasedAt ? new Date(loan.releasedAt).toLocaleDateString() : "N/A"}
                            </p>
                          </div>
                        </div>

                        {loan.purpose && (
                          <div className="bg-muted/40 rounded-lg p-3 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">Purpose: </span>
                            {loan.purpose}
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-col gap-2 shrink-0">
                        {/* Ask to Return button on ON_LOAN */}
                        {loan.status === "ON_LOAN" && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setReturnTarget(loan);
                              setReturnRemarks("");
                              setReturnError(null);
                            }}
                          >
                            <RotateCcw className="size-4" aria-hidden="true" />
                            Ask to Return
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!assets.some(a => a.id === loan.asset.tag)}
                          onClick={() => setDetailTag(loan.asset.tag)}
                        >
                          <Wrench className="size-4" aria-hidden="true" />
                          Report an issue
                        </Button>

                        <AccountabilityFormButton loanId={loan.loanId} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Waiting Section */}
      {activeTab === "waiting" && (
        <div>
          {loading && loans.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading waiting requests...</p>
          ) : filteredWaiting.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              You have no loan requests currently waiting for approval or release.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredWaiting.map((loan) => (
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
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-foreground">{loan.asset.name}</p>
                          <Badge variant="tag">{loan.asset.tag}</Badge>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-muted-foreground">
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
                            <p className="font-semibold tabular-nums text-foreground">{loan.returnBy}</p>
                          </div>
                          <div className="flex flex-col gap-1">
                            <p className="text-xs font-medium text-muted-foreground">
                              Status detail
                            </p>
                            <p className="font-medium text-foreground">
                              {loan.status === "PENDING_APPROVAL"
                                ? "Awaiting Lab Head approval"
                                : "Approved, awaiting TSG release"}
                            </p>
                          </div>
                        </div>

                        {loan.purpose && (
                          <div className="bg-muted/40 rounded-lg p-3 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">Purpose: </span>
                            {loan.purpose}
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-col gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-destructive/30 text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground"
                          onClick={() => {
                            setCancelTarget(loan);
                            setCancelError(null);
                          }}
                        >
                          <Ban className="size-4" aria-hidden="true" />
                          Cancel Request
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* History Section */}
      {activeTab === "history" && (
        <div>
          {loading && loans.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading borrowing history...</p>
          ) : filteredHistory.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              No previous borrowing history found.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredHistory.map((loan) => (
                <Card key={loan.loanId} className={cn("overflow-hidden opacity-90", loanCardAccentClass(loan.status, loan.isOverdue))}>
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex-1 min-w-0 flex flex-col gap-2">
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

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span>Return-by: {loan.returnBy}</span>
                          {loan.closedAt && <span>Closed: {new Date(loan.closedAt).toLocaleDateString()}</span>}
                        </div>

                        {loan.decisionRemarks && loan.status === "DECLINED" && (
                          <Alert variant="destructive" className="mt-1 py-3">
                            <AlertCircle className="size-4" aria-hidden="true" />
                            <AlertDescription className="text-xs">
                              <span className="font-semibold">Decline reason: </span>
                              {loan.decisionRemarks}
                            </AlertDescription>
                          </Alert>
                        )}
                      </div>

                      {loan.status === "RETURNED" && (
                        <div className="shrink-0">
                          <AccountabilityFormButton loanId={loan.loanId} />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* The asset detail, opened from Report an issue; its Request Repair button opens the report form. */}
      <AssetDetailModal asset={assets.find(a => a.id === detailTag) ?? null} onClose={() => setDetailTag(null)} />

      {/* Cancel Request Dialog */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open) setCancelTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Loan Request</DialogTitle>
            <DialogDescription>
              {cancelTarget && (
                <span>
                  Are you sure you want to cancel your request for {cancelTarget.asset.name} ({cancelTarget.asset.tag})?
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          {cancelError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" aria-hidden="true" />
              <AlertDescription>{cancelError}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelTarget(null)}
              disabled={cancelling}
            >
              Keep Request
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelling}
              onClick={handleConfirmCancel}
            >
              {cancelling ? "Cancelling..." : "Confirm Cancellation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ask to Return Dialog */}
      <Dialog open={Boolean(returnTarget)} onOpenChange={(open) => { if (!open) setReturnTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ask to Return Asset</DialogTitle>
            <DialogDescription>
              {returnTarget && (
                <span>
                  Notify TSG that you are ready to return {returnTarget.asset.name} ({returnTarget.asset.tag}).
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-2">
            {returnError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertDescription>{returnError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="return-remarks">
                Return remarks (optional)
              </Label>
              <Textarea
                id="return-remarks"
                value={returnRemarks}
                onChange={(e) => setReturnRemarks(e.target.value)}
                placeholder="Mention asset condition, returned accessories, or preferred drop-off time..."
                rows={3}
                maxLength={255}
              />
              <div className="flex justify-between items-center text-xs text-muted-foreground tabular-nums">
                <span>TSG will inspect the asset upon handover.</span>
                <span>{returnRemarks.length} / 255</span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReturnTarget(null)}
              disabled={requestingReturn}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={requestingReturn}
              onClick={handleConfirmReturnRequest}
            >
              {requestingReturn ? "Submitting..." : "Submit Return Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
