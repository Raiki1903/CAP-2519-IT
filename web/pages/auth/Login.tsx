/**
 * Login screen: email and password sign-in for every role.
 * Layer: page. Called by app/routes.tsx at /login.
 * Calls: api/auth.api.ts login(), state/session.tsx setRole(), setCookie() (the login marker), and sessionEnded.
 * Used by: every role.
 */
import { useState } from "react";
import { useNavigate } from "react-router";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import dlsuLoginBg from "@web/assets/dlsu-login-bg.jpg";
import { useSession, roleToSlug, setCookie, SESSION_MARKER_COOKIE, SESSION_MARKER_DAYS } from "@web/state/session";
import * as authApi from "@web/api/auth.api";
import type { Role } from "@shared/enums/role";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Label } from "@web/components/ui/label";

/**
 * Checks the email is a @dlsu.edu.ph address, signs in through authApi.login(), writes the login
 * marker cookie, and opens the role's dashboard; the server's own session cookie arrives with the login answer.
 * Any refusal, server error, or network failure shows a message and stays on this page. After the server ended
 * a session (a 401), it says so above the form. Takes no props.
 */
export function Login() {
  const navigate = useNavigate();
  const { setRole, sessionEnded } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      setError("Please enter your institutional email address.");
      return;
    }
    if (!email.toLowerCase().endsWith("@dlsu.edu.ph")) {
      setError("Only @dlsu.edu.ph institutional accounts are permitted.");
      return;
    }
    if (!password) {
      setError("Please enter your security password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let determinedRole: Role;

      try {
        const data = await authApi.login(email.trim(), password);
        if (!data.success || !data.role) {
          setLoading(false);
          setError(data.error || "Invalid institutional email address or password.");
          return;
        }
        determinedRole = data.role as Role;
      } catch {
        // TODO(H-16): the server could not be reached, but the message blames the password. Step 13 (typed errors).
        setLoading(false);
        setError("Invalid institutional email address or password.");
        return;
      }

      // The login marker: no personal data, only "a login exists", so a reload knows to ask /me.
      // The server trusts the HttpOnly adric_session cookie the login answer set, never this one.
      setCookie(SESSION_MARKER_COOKIE, "1", SESSION_MARKER_DAYS);

      setTimeout(() => {
        setRole(determinedRole);
        navigate(`/${roleToSlug[determinedRole]}`);
      }, 400);

    } catch {
      setLoading(false);
      setError("An error occurred during authentication. Please try again.");
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left institutional overview panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-sidebar text-sidebar-foreground flex-col justify-between p-10 border-r border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-card flex items-center justify-center overflow-hidden p-1">
            <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
          </div>
          <div className="flex flex-col">
            <p className="text-base font-semibold text-sidebar-accent-foreground font-heading">
              AdRIC BEGA
            </p>
            <p className="text-xs text-sidebar-muted">DLSU College of Computer Studies</p>
          </div>
        </div>

        <div className="flex flex-col gap-6 max-w-md">
          <div className="flex flex-col gap-3">
            <h2 className="text-3xl font-semibold text-sidebar-accent-foreground leading-snug">
              Laboratory asset management for DLSU CCS AdRIC
            </h2>
            <p className="text-sm text-sidebar-foreground/85 leading-relaxed">
              Track equipment registration, loans, inspections, maintenance, and retirement across AdRIC research laboratories.
            </p>
          </div>

          <ul className="flex flex-col gap-3 pt-2 text-sm text-sidebar-foreground">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="size-4 text-sidebar-primary mt-1 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Register and tag laboratory equipment with QR codes</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="size-4 text-sidebar-primary mt-1 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Manage researcher loan requests, releases, and returns</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="size-4 text-sidebar-primary mt-1 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Record equipment inspections, repairs, and condition checks</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="size-4 text-sidebar-primary mt-1 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Track equipment across Manila, Laguna, and McKinley campuses</span>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-1 text-xs text-sidebar-muted border-t border-sidebar-border pt-5">
          <p className="font-medium text-sidebar-foreground">De La Salle University</p>
          <p>Advanced Research Institute for Informatics, Computing and Networking</p>
        </div>
      </div>

      {/* Right sign-in form panel */}
      <div className="lg:col-span-7 relative overflow-hidden flex items-center justify-center p-4 sm:p-8 bg-background">
        <img
          src={dlsuLoginBg}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover opacity-20 pointer-events-none select-none"
        />
        <div className="relative z-10 w-full max-w-md bg-card rounded-xl border border-border shadow-float p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="size-9 rounded-lg flex items-center justify-center bg-card border border-border overflow-hidden p-1">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
            </div>
            <div className="flex flex-col">
              <p className="text-sm font-semibold text-foreground font-heading">
                AdRIC BEGA
              </p>
              <p className="text-xs text-muted-foreground">DLSU College of Computer Studies</p>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Use your institutional <span className="font-medium text-foreground">@dlsu.edu.ph</span> account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="email" className="text-xs font-medium text-foreground">
                DLSU email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="username@dlsu.edu.ph"
                className="h-10"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password" className="text-xs font-medium text-foreground">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-10 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 cursor-pointer"
                >
                  {showPassword
                    ? <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    : <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {sessionEnded && !error && (
              <Alert variant="warning" role="status">
                <AlertCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <AlertDescription className="text-xs">
                  Your session has ended. Please log in again.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <Lock className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sign in</span>
                </>
              )}
            </Button>
          </form>

          <div className="pt-5 border-t border-border text-center flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">New Researcher or Staff member?</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/register")}
              className="w-full text-primary border-primary/25 hover:bg-secondary/70"
            >
              Register new account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
