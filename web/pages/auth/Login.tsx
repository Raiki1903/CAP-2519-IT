/**
 * Login screen: email and password sign-in for every role.
 * Layer: page. Called by app/routes.tsx at /login.
 * Calls: api/auth.api.ts login(), state/session.tsx setRole(), setCookie() (the login marker), and sessionEnded.
 * Used by: every role.
 */
import { useState } from "react";
import { useNavigate } from "react-router";
import { Eye, EyeOff, Lock, CheckCircle2 } from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import dlsuLoginBg from "@web/assets/dlsu-login-bg.jpg";
import { useSession, roleToSlug, setCookie, SESSION_MARKER_COOKIE, SESSION_MARKER_DAYS } from "@web/state/session";
import * as authApi from "@web/api/auth.api";
import type { Role } from "@shared/enums/role";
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
      <div className="hidden lg:flex lg:col-span-5 bg-[#0B1F16] text-slate-100 flex-col justify-between p-10 border-r border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center overflow-hidden p-0.5">
            <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <p className="text-base font-semibold text-white tracking-tight" style={{ fontFamily: "var(--font-heading)" }}>
              AdRIC BEGA
            </p>
            <p className="text-xs text-emerald-300/90">DLSU College of Computer Studies</p>
          </div>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
              Bridge for Equipment Governance &amp; Accountability
            </p>
            <h2 className="text-3xl font-semibold text-white leading-snug tracking-tight">
              Empowering computing research through responsible stewardship.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              In alignment with DLSU&rsquo;s mission to lead in learner-centered research and societal transformation, AdRIC BEGA safeguards the institutional resources that enable the Advanced Research Institute for Informatics, Computing and Networking to thrive across campuses.
            </p>
          </div>

          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
              <span>Stewardship and accountability in service of research</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
              <span>Seamless continuity across Manila, Laguna, and McKinley</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
              <span>Advancing computing innovation for societal impact</span>
            </li>
          </ul>
        </div>

        <div className="text-xs text-slate-400 border-t border-white/10 pt-5">
          De La Salle University · Advanced Research Institute for Informatics, Computing and Networking
        </div>
      </div>

      {/* Right sign-in form panel */}
      <div className="lg:col-span-7 relative overflow-hidden flex items-center justify-center p-4 sm:p-8 bg-background">
        <img
          src={dlsuLoginBg}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover scale-105 blur-[2px] opacity-35 pointer-events-none select-none"
        />
        <div className="relative z-10 w-full max-w-[420px] bg-card/95 backdrop-blur-[2px] rounded-xl border border-border shadow-lg p-6 sm:p-8">
          <div className="flex items-center gap-2.5 mb-6 lg:hidden">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-white border border-border overflow-hidden p-0.5">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                AdRIC BEGA
              </p>
              <p className="text-xs text-muted-foreground">DLSU College of Computer Studies</p>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Use your institutional <span className="font-medium text-foreground">@dlsu.edu.ph</span> account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                DLSU Email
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

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold text-foreground">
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
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {sessionEnded && !error && (
              <div role="status" className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                Your session has ended. Please log in again.
              </div>
            )}

            {error && (
              <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700">
                <span className="font-semibold">Error:</span> {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-10 mt-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Signing in...</span>
                </span>
              ) : (
                <span className="flex items-center gap-2 justify-center">
                  <Lock size={15} /> Sign In
                </span>
              )}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-border text-center space-y-2.5">
            <p className="text-xs text-muted-foreground">New Researcher or Staff member?</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/register")}
              className="w-full h-9 text-xs font-semibold text-primary border-primary/25 hover:bg-secondary/70"
            >
              Register New Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
