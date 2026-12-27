/**
 * Loan status colours: one badge style and one card border highlight per loan status, so every loan list colours a status the same way.
 * Layer: feature component (style table). Called by LoansPage, ResearcherMyLoans, and LabHeadLoanRequests. Calls nothing.
 * Used by: TSG Returns tab, Researcher My Loans, Lab Head Requests.
 */

/** The semantic badge classes of each loan status. The word on the badge is the server's `statusLabel`, never typed here. */
const LOAN_STATUS_BADGE: Record<string, string> = {
  PENDING_APPROVAL: "bg-warning-subtle text-warning-subtle-foreground border-warning/25",
  PENDING_RELEASE: "bg-info-subtle text-info-subtle-foreground border-info/25",
  ON_LOAN: "bg-success-subtle text-success-subtle-foreground border-success/25",
  RETURN_REQUESTED: "bg-info-subtle text-info-subtle-foreground border-info/30",
  RETURNED: "bg-muted text-muted-foreground border-border",
  DECLINED: "bg-destructive-subtle text-destructive-subtle-foreground border-destructive/25",
  CANCELLED: "bg-muted text-muted-foreground border-border",
  ENDED_BY_MAINTENANCE: "bg-warning-subtle text-warning-subtle-foreground border-warning/25",
  ENDED_BY_LOSS: "bg-destructive-subtle text-destructive-subtle-foreground border-destructive/25",
};

/** Full-perimeter semantic border classes for a loan card. */
const LOAN_STATUS_ACCENT: Record<string, string> = {
  PENDING_APPROVAL: "border-warning/30",
  PENDING_RELEASE: "border-info/30",
  ON_LOAN: "border-success/30",
  RETURN_REQUESTED: "border-info/40",
};

/**
 * Returns the badge classes for a loan status, to go on a `Badge variant="outline"`.
 *
 * @param status a loan status such as "ON_LOAN"
 * @returns colour classes; a neutral fill for a status not in the table
 */
export function loanStatusBadgeClass(status: string): string {
  return LOAN_STATUS_BADGE[status] ?? "bg-muted text-muted-foreground border-border";
}

/**
 * Returns the full-perimeter border styling for a loan card. An overdue loan uses the destructive tint whatever its status.
 *
 * @param status a loan status such as "ON_LOAN"
 * @param isOverdue the loan's `isOverdue` flag
 */
export function loanCardAccentClass(status: string, isOverdue: boolean): string {
  if (isOverdue) return "border-destructive/40 bg-destructive-subtle/20";
  return LOAN_STATUS_ACCENT[status] ?? "border-border";
}
