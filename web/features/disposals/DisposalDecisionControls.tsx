/**
 * Disposal decision controls: Approve and Decline (with the reason written) for a Pending disposal, for the Director and
 * the Secretary.
 * Layer: feature component. Called by pages/director/AdRICDirectorDashboard.tsx and features/notifications/NotificationCenter.tsx.
 * Calls: api/retirements.api.ts decideRetirement(), state/session.tsx (who is signed in).
 * Used by: the Director's Retirement/Disposal Approvals tab and the bell of the Director and the Secretary.
 */
import { useState } from "react";
import type { Retirement } from "@shared/types/retirements";
import * as retirementsApi from "@web/api/retirements.api";
import { useSession } from "@web/state/session";
import { Button } from "@web/components/ui/button";

/**
 * Shows Approve and Decline for a Pending disposal. Decline opens a remarks box and needs the reason. Someone who requested
 * the disposal themself sees a note instead of the buttons; the server refuses them anyway. A refusal shows the server's
 * sentence under the buttons.
 *
 * @param retirement the Pending disposal
 * @param onDecided called after the server saved the decision, so the caller reloads the shared lists
 */
export function DisposalDecisionControls({ retirement, onDecided }: { retirement: Retirement; onDecided: () => Promise<void> | void }) {
  const { currentUser } = useSession();
  const [declining, setDeclining] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRequester = !("hidden" in retirement.requestedBy) && retirement.requestedBy.userId === currentUser?.userId;
  if (isRequester) {
    return <p className="text-xs text-muted-foreground">You requested this retirement, so someone else decides it.</p>;
  }

  const decide = async (decision: "approve" | "deny") => {
    setWorking(true);
    setError(null);
    try {
      const data = await retirementsApi.decideRetirement(retirement.retirementId, { decision, decisionRemarks: remarks.trim() || null });
      if (!data.success) {
        setError(data.error || "The decision could not be saved. Please try again.");
        return;
      }
      await onDecided();
    } catch (err: any) {
      setError(err?.message || "The server could not be reached. Please try again.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2 w-full" onClick={e => e.stopPropagation()}>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={working}
          className="border-destructive/30 text-destructive hover:bg-destructive-subtle hover:text-destructive-subtle-foreground"
          onClick={() => { setDeclining(true); setError(null); }}
        >
          Decline
        </Button>
        <Button size="sm" disabled={working} onClick={() => decide("approve")}>
          {working && !declining ? "Working..." : "Approve Retirement"}
        </Button>
      </div>
      {declining && (
        <div className="w-full flex flex-col gap-2">
          <textarea
            value={remarks}
            onChange={e => setRemarks(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="Reason for declining"
            aria-label="Reason for declining"
            className="w-full rounded-md border border-input bg-input-background px-3 py-2 text-xs text-foreground placeholder:text-placeholder focus-visible:outline-2 focus-visible:outline-ring resize-none"
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setDeclining(false)}>Cancel</Button>
            <Button size="sm" variant="destructive" disabled={working || !remarks.trim()} onClick={() => decide("deny")}>
              {working ? "Working..." : "Confirm decline"}
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-destructive text-right">{error}</p>}
    </div>
  );
}
