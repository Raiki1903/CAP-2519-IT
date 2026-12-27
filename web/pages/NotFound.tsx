/**
 * Not-found screen for any URL the router does not know.
 * Layer: page. Called by app/routes.tsx (the "*" route). Calls state/session.tsx (the role and its home page).
 * Used by: every role, and visitors who are not signed in.
 */
import { useNavigate } from "react-router";
import { useSession, roleDefaultPath } from "@web/state/session";
import { Shield, AlertTriangle, ArrowLeft } from "lucide-react";
import { Button } from "@web/components/ui/button";
import { Card, CardContent } from "@web/components/ui/card";

/** Says the page does not exist and offers Go Back, and the user's home page when signed in or else the login page. Takes no props. */
export function NotFound() {
  const navigate = useNavigate();
  const { role } = useSession();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-md w-full text-center">
        <CardContent className="py-8 flex flex-col items-center gap-4">
          <div className="size-12 rounded-xl bg-destructive-subtle border border-destructive/20 flex items-center justify-center text-destructive">
            <AlertTriangle className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="text-xl font-semibold text-foreground">Page not found</h1>
            <p className="text-sm text-muted-foreground">
              This page does not exist or may have been moved.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
            <Button variant="outline" onClick={() => navigate(-1)}>
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Go back
            </Button>
            <Button onClick={() => navigate(role ? roleDefaultPath[role] : "/login")}>
              <Shield className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {role ? "Go to my home page" : "Return to sign in"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
