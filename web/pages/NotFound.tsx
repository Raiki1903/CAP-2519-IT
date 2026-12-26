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
        <CardContent className="pt-8 pb-8 flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-destructive">
            <AlertTriangle size={22} />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">
              Error 404
            </p>
            <h1 className="text-xl font-semibold text-foreground">Page Not Found</h1>
            <p className="text-sm text-muted-foreground mt-1">
              This page does not exist or may have been moved.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full">
            <Button variant="outline" onClick={() => navigate(-1)} className="gap-1.5">
              <ArrowLeft size={14} /> Go Back
            </Button>
            <Button onClick={() => navigate(role ? roleDefaultPath[role] : "/login")} className="gap-1.5">
              <Shield size={14} /> {role ? "Go to my home page" : "Return to Login"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
