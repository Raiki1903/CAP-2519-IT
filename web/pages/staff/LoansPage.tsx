/**
 * Asset Loans page for TSG staff: Releases, Returns, and Clearance tabs.
 * Layer: page. Called by app/routes.tsx at /staff/loans.
 * Calls: api/loans.api.ts listLoansByStatus(), LoanReleaseDialog, LoanReceiveDialog, ClearanceTab, loans/loanStatusStyles.ts.
 * Used by: TSG Staff.
 */
import { useEffect, useState, useMemo } from "react";
import { Search, CheckCircle2, AlertCircle, RefreshCw, Package, RotateCcw } from "lucide-react";
import { PAGE_TITLES } from "@shared/constants/pageTitles";
import { useSession } from "@web/state/session";
import { listLoansByStatus } from "@web/api/loans.api";
import { AssetTagBadge } from "@web/features/assets/assetBadges";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Badge } from "@web/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@web/components/ui/tabs";
import { Card } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { cn } from "@web/components/ui/utils";
import { LoanReleaseDialog } from "@web/features/loans/LoanReleaseDialog";
import { LoanReceiveDialog } from "@web/features/loans/LoanReceiveDialog";
import { ClearanceTab } from "@web/features/loans/ClearanceTab";
import { CLEARANCE_LOAN_STATUSES, buildClearanceRows } from "@web/features/loans/clearanceRows";
import { loanStatusBadgeClass } from "@web/features/loans/loanStatusStyles";
import type { Loan } from "@shared/types/loans";

/**
 * Main Asset Loans management screen with Releases, Returns, and Clearance tabs.
 */
export function LoansPage() {
  const { role, currentUser } = useSession();

  const [activeTab, setActiveTab] = useState<"releases" | "returns" | "clearance">("releases");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [releases, setReleases] = useState<Loan[]>([]);
  const [returns, setReturns] = useState<Loan[]>([]);
  const [clearanceLoans, setClearanceLoans] = useState<Loan[]>([]);

  const [selectedReleaseLoan, setSelectedReleaseLoan] = useState<Loan | null>(null);
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);

  const [selectedReturnLoan, setSelectedReturnLoan] = useState<Loan | null>(null);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);

  const isTsg = role === "Staff" && currentUser?.staffUnit === "TSG";

  const loadData = async () => {
    if (!isTsg) return;
    setLoading(true);

    try {
      const [releasesRes, returnsRes, clearanceRes] = await Promise.all([
        listLoansByStatus(["PENDING_RELEASE"]),
        listLoansByStatus(["RETURN_REQUESTED", "ON_LOAN"]),
        listLoansByStatus([...CLEARANCE_LOAN_STATUSES]),
      ]);

      if (releasesRes.success && Array.isArray(releasesRes.loans)) {
        setReleases(releasesRes.loans);
      }

      if (returnsRes.success && Array.isArray(returnsRes.loans)) {
        // Return Requested first, then On Loan
        const sortedReturns = [...(returnsRes.loans as Loan[])].sort((a, b) => {
          if (a.status === "RETURN_REQUESTED" && b.status !== "RETURN_REQUESTED") return -1;
          if (a.status !== "RETURN_REQUESTED" && b.status === "RETURN_REQUESTED") return 1;
          return new Date(a.returnBy).getTime() - new Date(b.returnBy).getTime();
        });
        setReturns(sortedReturns);
      }

      if (clearanceRes.success && Array.isArray(clearanceRes.loans)) {
        setClearanceLoans(clearanceRes.loans);
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to load loan queues." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [isTsg]);

  const filterLoans = (list: Loan[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (l) =>
        l.asset.tag.toLowerCase().includes(q) ||
        l.asset.name.toLowerCase().includes(q) ||
        (l.borrower && "name" in l.borrower && l.borrower.name.toLowerCase().includes(q))
    );
  };

  const filteredReleases = useMemo(() => filterLoans(releases), [releases, searchQuery]);
  const filteredReturns = useMemo(() => filterLoans(returns), [returns, searchQuery]);
  const clearanceRows = useMemo(() => buildClearanceRows(clearanceLoans), [clearanceLoans]);
  const filteredClearanceRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q ? clearanceRows.filter((r) => r.name.toLowerCase().includes(q)) : clearanceRows;
  }, [clearanceRows, searchQuery]);

  if (!isTsg) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center flex flex-col items-center gap-3">
        <div className="size-12 rounded-xl bg-destructive-subtle text-destructive flex items-center justify-center">
          <AlertCircle className="size-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">Access Restricted</h1>
        <p className="text-sm text-muted-foreground">
          The {PAGE_TITLES.loans} console is restricted to TSG staff accounts.
        </p>
      </div>
    );
  }

  const handleReleaseSuccess = (loanId: number) => {
    setFeedback({
      type: "success",
      text: `Loan #${loanId} released successfully. Opening Accountability Form...`,
    });
    loadData();
    // Open the accountability form
    window.open(`/loans/${loanId}/accountability-form`, "_blank");
  };

  const handleReceiveSuccess = (message: string) => {
    setFeedback({ type: "success", text: message });
    loadData();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="pb-4 border-b border-border flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-foreground text-2xl font-semibold tracking-tight mb-1">{PAGE_TITLES.loans}</h1>
          <p className="text-muted-foreground text-sm">
            Process equipment handovers, inspect returns, manage active loans, and prepare clearance records.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type === "success" ? "success" : "destructive"}>
          {feedback.type === "success" ? (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-4" aria-hidden="true" />
          )}
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{feedback.text}</span>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => setFeedback(null)}
              className="h-auto p-0 text-xs text-current"
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Tabs and Search */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as "releases" | "returns" | "clearance")} className="gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="releases" className="text-xs gap-2">
              <span>Releases</span>
              <Badge variant="secondary" className="tabular-nums">{releases.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="returns" className="text-xs gap-2">
              <span>Returns</span>
              <Badge variant="secondary" className="tabular-nums">{returns.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="clearance" className="text-xs gap-2">
              <span>Clearance</span>
              <Badge variant="secondary" className="tabular-nums">{clearanceRows.length}</Badge>
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
            <Input
              type="text"
              aria-label={activeTab === "clearance" ? "Search borrower name" : "Search loans by tag, asset, or borrower"}
              placeholder={activeTab === "clearance" ? "Search borrower name..." : "Search tag, asset, or borrower..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Tab 1: Releases */}
        <TabsContent value="releases" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Package className="size-5 text-primary shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Pending Releases</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Approved borrow requests awaiting equipment handover and TSG release inspection.
            </p>
          </div>

          {filteredReleases.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              {searchQuery ? "No pending releases match your filter." : "No loans waiting for release."}
            </div>
          ) : (
            <Card className="overflow-hidden p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset tag</TableHead>
                    <TableHead>Asset name</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Destination</TableHead>
                    <TableHead>Return by</TableHead>
                    <TableHead>Approved by</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReleases.map((l) => {
                    const borrower = l.borrower && "name" in l.borrower ? l.borrower.name : "Researcher";
                    const approver = l.decidedBy && "name" in l.decidedBy ? l.decidedBy.name : "Lab Head";
                    const destination = `${l.destinationLab?.code ?? "Home"}${l.destinationRoom ? ` - ${l.destinationRoom}` : ""}`;

                    return (
                      <TableRow key={l.loanId}>
                        <TableCell>
                          <AssetTagBadge tag={l.asset.tag} />
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">{l.asset.name}</TableCell>
                        <TableCell className="text-sm text-foreground">{borrower}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{destination}</TableCell>
                        <TableCell className="text-xs text-foreground font-medium tabular-nums">{l.returnBy}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{approver}</TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setSelectedReleaseLoan(l);
                              setReleaseDialogOpen(true);
                            }}
                          >
                            Release
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        {/* Tab 2: Returns */}
        <TabsContent value="returns" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <RotateCcw className="size-5 text-primary shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Incoming Returns &amp; Active Loans</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Requested returns and walk-in returns for active loans out with researchers.
            </p>
          </div>

          {filteredReturns.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-muted/30 border border-dashed border-border rounded-xl">
              {searchQuery ? "No returns match your filter." : "No active loans out for return."}
            </div>
          ) : (
            <Card className="overflow-hidden p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset tag</TableHead>
                    <TableHead>Asset name</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Return due</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReturns.map((l) => {
                    const borrower = l.borrower && "name" in l.borrower ? l.borrower.name : "Researcher";

                    return (
                      <TableRow key={l.loanId}>
                        <TableCell>
                          <AssetTagBadge tag={l.asset.tag} />
                        </TableCell>
                        <TableCell className="text-sm font-medium text-foreground">{l.asset.name}</TableCell>
                        <TableCell className="text-sm text-foreground">{borrower}</TableCell>
                        <TableCell className="text-xs text-foreground font-medium tabular-nums">{l.returnBy}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className={cn("font-medium", loanStatusBadgeClass(l.status))}>
                              {l.statusLabel}
                            </Badge>
                            {l.status === "ON_LOAN" && (
                              <Badge variant="outline" className="text-muted-foreground">
                                Walk-in
                              </Badge>
                            )}
                            {l.isOverdue && (
                              <Badge variant="destructive">
                                Overdue
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setSelectedReturnLoan(l);
                              setReturnDialogOpen(true);
                            }}
                          >
                            Receive
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        {/* Tab 3: Clearance */}
        <TabsContent value="clearance">
          <ClearanceTab rows={filteredClearanceRows} searching={Boolean(searchQuery.trim())} />
        </TabsContent>
      </Tabs>

      {/* Release Dialog */}
      <LoanReleaseDialog
        loan={selectedReleaseLoan}
        open={releaseDialogOpen}
        onOpenChange={setReleaseDialogOpen}
        onSuccess={handleReleaseSuccess}
      />

      {/* Return Receive Dialog */}
      <LoanReceiveDialog
        loan={selectedReturnLoan}
        open={returnDialogOpen}
        onOpenChange={setReturnDialogOpen}
        onSuccess={handleReceiveSuccess}
      />
    </div>
  );
}
