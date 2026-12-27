/**
 * No-access screen: shown in place of a page that belongs to another role.
 * Layer: page. Called by app/layouts/RootLayout.tsx when a signed-in user opens another role's URL.
 * Calls: state/session.tsx (the role, its name, and its home page). No api calls.
 * Used by: every role.
 */
import { useNavigate } from "react-router";
import { ShieldAlert } from "lucide-react";
import { useSession, sessionRoleLabel, roleDefaultPath } from "@web/state/session";
import { Button } from "@web/components/ui/button";
import { Card, CardContent } from "@web/components/ui/card";

/**
 * Tells a signed-in user that the page they opened is for another role, names their own role, and offers
 * their home page. The other role's page is never mounted, so it sends no requests (the server would refuse
 * them anyway, requireRole). Takes no props.
 */
export function NoAccess() {
  const { role, currentUser } = useSession();
  const navigate = useNavigate();
  if (!role) return null;

  return (
    <div className="flex justify-center pt-10">
      <Card className="max-w-md w-full text-center">
        <CardContent className="py-8 flex flex-col items-center gap-4">
          <div className="size-12 rounded-xl bg-warning-subtle border border-warning/20 flex items-center justify-center text-warning">
            <ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="text-lg font-semibold text-foreground">You don't have access to this page</h1>
            <p className="text-sm text-muted-foreground">
              You are signed in as {sessionRoleLabel(role, currentUser?.staffUnit)}. This page is for another role.
            </p>
          </div>
          <Button className="mt-2" onClick={() => navigate(roleDefaultPath[role])}>
            Go to my home page
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
