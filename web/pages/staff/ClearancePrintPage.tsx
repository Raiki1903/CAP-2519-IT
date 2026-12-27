/**
 * Printable Return and Clearance Record (Appendix 4 of CCS Equipment Monitoring Policies).
 * Layer: page. Mounted by app/routes.tsx at /staff/clearance/:userId outside RootLayout.
 * Calls: api/loans.api.ts (printClearanceRecord).
 * Used by: TSG Staff to print an official equipment return and clearance certificate for a researcher.
 */
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { Printer, ArrowLeft, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import * as loansApi from "@web/api/loans.api";
import { ADRIC_FULL_NAME } from "@shared/constants/adric";
import adricLogo from "@web/assets/adric-logo.png";
import type { ClearanceRecord, Loan } from "@shared/types/loans";
import { Button } from "@web/components/ui/button";
import { cn } from "@web/components/ui/utils";

/**
 * Clearance print page rendering AdRIC's Return and Clearance Form (Appendix 4 of the manuscript).
 * Fetches clearance record using POST /api/users/:userId/clearance-record.
 */
export function ClearancePrintPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();

  const [record, setRecord] = useState<ClearanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setError("No user ID specified.");
      setLoading(false);
      return;
    }

    let isMounted = true;
    loansApi
      .printClearanceRecord(userId)
      .then((res) => {
        if (!isMounted) return;
        if (!res.success) {
          setError(res.error || "Failed to load clearance record.");
        } else {
          setRecord({
            person: res.person,
            cleared: res.cleared,
            loans: (res.loans as Loan[]) || [],
          });
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err?.message || "Failed to connect to server.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userId]);

  // The page opens in its own tab from the Clearance tab, so Back closes it. A tab the browser will not close (one opened by
  // a pasted link) stays open, and then Back goes to the previous page instead.
  const handleBack = () => {
    window.close();
    setTimeout(() => {
      if (!window.closed) navigate(-1);
    }, 100);
  };

  const handlePrint = () => {
    if (!record) return;
    const lastName = record.person.name.split(" ").slice(-1)[0] || "borrower";
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const safeLastName = lastName.toLowerCase().replace(/[^a-z0-9]/g, "");

    const oldTitle = document.title;
    document.title = `clearance_${safeLastName}_${yyyy}${mm}${dd}`;
    window.print();
    setTimeout(() => {
      document.title = oldTitle;
    }, 1000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center p-6">
          <p className="text-sm font-medium text-foreground">Preparing official clearance record...</p>
          <p className="text-xs text-muted-foreground mt-1">Calling clearance logging service</p>
        </div>
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full bg-card border border-border rounded-xl p-6 shadow-sm text-center flex flex-col items-center gap-3">
          <AlertTriangle className="text-destructive size-8" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Unable to Prepare Clearance Record</h2>
          <p className="text-xs text-destructive-subtle-foreground bg-destructive-subtle border border-destructive/20 rounded p-3 w-full">
            {error || "Clearance record not found."}
          </p>
          <Button variant="outline" size="sm" onClick={handleBack}>
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const { person, cleared, loans } = record;
  const labList = person.labs.map((l) => l.code).join(", ") || "None";
  const now = new Date();
  const dateFormatted = now.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-background text-slate-900 py-6 px-4 print:p-0 print:bg-white">
      {/* Top action bar: hidden when printing */}
      <div className="max-w-4xl mx-auto mb-4 flex items-center justify-between gap-3 print:hidden">
        <Button variant="outline" size="sm" onClick={handleBack}>
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handlePrint}>
            <Printer className="size-3.5" aria-hidden="true" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="max-w-4xl mx-auto bg-white border border-slate-300 shadow-sm p-8 print:border-none print:shadow-none print:p-0 tabular-nums">
        {/* Header */}
        <div className="border-b-2 border-slate-900 pb-4 mb-6 flex items-center justify-center gap-4">
          <img src={adricLogo} alt="AdRIC logo" className="h-14 w-auto shrink-0 object-contain" />
          <div className="text-center flex flex-col gap-0.5">
            <p className="text-xs font-medium text-slate-600">
              De La Salle University - Manila
            </p>
            <p className="text-sm font-semibold text-slate-800">
              College of Computer Studies
            </p>
            <p className="text-xs font-medium text-slate-600">
              {ADRIC_FULL_NAME}
            </p>
            <h1 className="text-lg font-semibold text-slate-950 mt-1">
              Asset Return and Clearance Record
            </h1>
            <p className="text-xs text-slate-500">
              Appendix 4 - CCS Equipment Monitoring Policies
            </p>
          </div>
        </div>

        {/* Person / Account Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 p-4 bg-slate-50 border border-slate-200 rounded mb-6 text-xs">
          <div>
            <p className="text-xs font-medium text-slate-500">Responsible Person</p>
            <p className="font-semibold text-slate-900 mt-0.5">{person.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">ID Number</p>
            <p className="font-mono font-medium text-slate-800 mt-0.5">{person.idNumber ?? "N/A"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Affiliated Labs</p>
            <p className="font-medium text-slate-800 mt-0.5">{labList}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Date Evaluated</p>
            <p className="font-medium text-slate-800 mt-0.5">{dateFormatted}</p>
          </div>
        </div>

        {/* Clearance Determination Banner */}
        <div
          className={cn(
            "p-4 rounded border-2 mb-6 flex items-center justify-between gap-4",
            cleared
              ? "bg-emerald-50 border-emerald-600 text-emerald-950"
              : "bg-red-50 border-red-600 text-red-950"
          )}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              {cleared ? (
                <CheckCircle2 className="size-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <XCircle className="size-4 text-red-700" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold">
                Clearance Issued: {cleared ? "Yes" : "No"}
              </span>
            </div>
            <p className="text-xs">
              {cleared
                ? "The borrower has returned all borrowed assets and has no pending liabilities, unpaid damages, or active loans."
                : "The borrower currently holds active loans, unreturned equipment, or items pending release. Clearance is withheld until all assets are received by TSG."}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span
              className={cn(
                "inline-block px-3 py-1 rounded text-xs font-semibold border",
                cleared
                  ? "bg-emerald-700 text-white border-emerald-800"
                  : "bg-red-700 text-white border-red-800"
              )}
            >
              {cleared ? "Cleared" : "Hold"}
            </span>
          </div>
        </div>

        {/* Released Loans Record Table */}
        <div className="mb-8 flex flex-col gap-2">
          <h2 className="text-xs font-semibold text-slate-800 border-b border-slate-300 pb-1">
            Asset Loan and Return History
          </h2>

          {loans.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              No asset loan records registered for this account.
            </p>
          ) : (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-left text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 text-xs border-b border-slate-300">
                    <th className="p-2 border-r border-slate-300 font-semibold">Loan ID</th>
                    <th className="p-2 border-r border-slate-300 font-semibold">Asset Tag and Name</th>
                    <th className="p-2 border-r border-slate-300 font-semibold">Status</th>
                    <th className="p-2 border-r border-slate-300 font-semibold">Return Date</th>
                    <th className="p-2 border-r border-slate-300 font-semibold">Return Condition</th>
                    <th className="p-2 border-r border-slate-300 font-semibold">Accessories</th>
                    <th className="p-2 font-semibold">TSG Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => {
                    const ret = loan.returnInspection;
                    return (
                      <tr key={loan.loanId} className="border-b border-slate-200">
                        <td className="p-2 border-r border-slate-200 font-mono font-semibold text-slate-800">
                          LOAN-{loan.loanId}
                        </td>
                        <td className="p-2 border-r border-slate-200 font-medium">
                          {loan.asset.tag} - {loan.asset.name}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <span
                            className={cn(
                              "font-semibold text-xs px-1.5 py-0.5 rounded",
                              loan.status === "RETURNED"
                                ? "bg-emerald-100 text-emerald-800"
                                : loan.isOverdue
                                  ? "bg-red-100 text-red-800"
                                  : "bg-amber-100 text-amber-800"
                            )}
                          >
                            {loan.statusLabel}
                          </span>
                        </td>
                        <td className="p-2 border-r border-slate-200 font-mono">
                          {loan.closedAt
                            ? new Date(loan.closedAt).toLocaleDateString()
                            : "Still Out"}
                        </td>
                        <td className="p-2 border-r border-slate-200 font-medium">
                          {ret ? ret.conditionLabel : "N/A"}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          {ret?.missingAccessories ? (
                            <span className="text-red-700 font-semibold">{ret.missingAccessories}</span>
                          ) : (
                            "Complete"
                          )}
                        </td>
                        <td className="p-2 text-slate-600">
                          {ret?.remarks || "N/A"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Signatures Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-8 pt-6 border-t border-slate-300 text-xs">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-10">Evaluated and Issued By:</p>
            <div className="border-b border-slate-900 w-4/5 pb-1">
              <span className="font-semibold text-slate-700">TSG Staff Representative</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Signature over printed name / Date</p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 mb-10">Acknowledged By:</p>
            <div className="border-b border-slate-900 w-4/5 pb-1">
              <span className="font-semibold text-slate-700">{person.name}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Responsible Person / Date</p>
          </div>
        </div>

        {/* Footer Policy Reference */}
        <div className="mt-12 text-xs text-slate-500 text-center border-t border-slate-200 pt-3">
          This clearance record certifies asset custody status at the date of evaluation under DLSU CCS AdRIC policy.
        </div>
      </div>
    </div>
  );
}
