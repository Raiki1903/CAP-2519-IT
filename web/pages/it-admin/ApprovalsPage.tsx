/**
 * IT Admin Approvals: the sign-ups waiting for a decision, each approved with a role and labs or rejected.
 * Layer: page. Called by app/routes.tsx at /it-admin/approvals.
 * Calls: state/pendingSignUps.tsx (the list), features/lookups/useLookups.ts (the labs), features/users/ApproveSignUpDialog.tsx
 * and features/users/RejectSignUpDialog.tsx.
 * Used by: the IT Admin.
 */
import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { USER_TYPE_LABELS } from "@shared/constants/signUp";
import type { User } from "@shared/types/users";
import { usePendingSignUps } from "@web/state/pendingSignUps";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { ApproveSignUpDialog } from "@web/features/users/ApproveSignUpDialog";
import { RejectSignUpDialog } from "@web/features/users/RejectSignUpDialog";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Badge } from "@web/components/ui/badge";
import { Button } from "@web/components/ui/button";
import { Card } from "@web/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";

/**
 * Lists the pending sign-ups, oldest first, with Approve and Reject on each row. The list reloads when the page opens.
 * A decided sign-up leaves the list at once. The table has no "Requested on" column: an account has no sign-up date
 * yet (module 6). Takes no props.
 */
export function ApprovalsPage() {
  const { users, loading, error, reload, remove } = usePendingSignUps();
  const { lookups, failed: lookupsFailed } = useFormLookups();
  const [approving, setApproving] = useState<User | null>(null);
  const [rejecting, setRejecting] = useState<User | null>(null);

  useEffect(() => {
    reload();
  }, [reload]);

  const decided = (userId: number) => {
    remove(userId);
    setApproving(null);
    setRejecting(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-foreground">Approvals</h1>
        <p className="text-muted-foreground text-sm">Review each sign-up, then give it a role and labs or decline it.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {lookupsFailed && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertDescription>Could not load the labs. Reload the page.</AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden p-0">
        <Table>
          <TableHeader>
            <TableRow>
              {["Name", "Email", "ID number", "User type", "Requested labs", "Action"].map(h => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  {loading ? "Loading sign-ups..." : "No sign-ups are waiting for approval."}
                </TableCell>
              </TableRow>
            ) : (
              users.map(user => (
                <TableRow key={user.userId}>
                  <TableCell className="font-semibold text-foreground">{user.firstName} {user.lastName}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell className="font-mono tabular-nums">{user.idNumber}</TableCell>
                  <TableCell>{USER_TYPE_LABELS[user.userType]}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.labs.length === 0
                        ? <span className="text-muted-foreground">None</span>
                        : user.labs.map(lab => <Badge key={lab.centerId} variant="outline">{lab.code}</Badge>)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => setApproving(user)} disabled={!lookups}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => setRejecting(user)}>Decline</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {approving && lookups && (
        <ApproveSignUpDialog key={approving.userId} user={approving} labs={lookups.labs} onClose={() => setApproving(null)} onApproved={decided} />
      )}
      {rejecting && (
        <RejectSignUpDialog key={rejecting.userId} user={rejecting} onClose={() => setRejecting(null)} onRejected={decided} />
      )}
    </div>
  );
}
