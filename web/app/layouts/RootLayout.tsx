/**
 * Signed-in frame: sidebar, mobile header, loading bar, page transition, and the notification bell.
 * Layer: shared (app shell). Called by app/routes.tsx for every route except login, sign-up, and not found.
 * Calls: state/session.tsx, state/serverData.tsx, layouts/Sidebar.tsx, features/notifications/NotificationCenter.tsx, pages/NoAccess.tsx.
 * Used by: every role.
 */
import { useState } from "react";
import { useOutlet, Navigate, useLocation, useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { useSession, roleToSlug, roleDefaultPath, sessionRoleLabel } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { Sidebar } from "./Sidebar";
import { NotificationCenter } from "@web/features/notifications/NotificationCenter";
import { NoAccess } from "@web/pages/NoAccess";
import { Menu } from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";

/**
 * Wraps every signed-in screen. Waits while a page load restores the session, then sends a visitor
 * with no role to /login and a signed-in user at "/" to their own default page. A signed-in user who opens
 * another role's URL gets the no-access screen inside the normal frame, so they see why and can go home.
 * These only choose screens: the server refuses another role's data by itself (requireRole).
 */
export function RootLayout() {
  const { role, setRole, currentUser, restoring, restoreAttempt, restoreFailed, retryRestore } = useSession();
  const { isDbLoading } = useServerData();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  // The page is taken once per render and kept by the leaving wrapper below. A plain <Outlet /> there
  // reads the router's current match, so the leaving wrapper rendered the new page too and every page
  // mounted twice on each URL change, loading its lists twice. (issue #92)
  const outlet = useOutlet();

  // After a reload or a typed URL the role is not known until /me answers. Redirecting before that
  // sent every reload to /login. (issue #49)
  if (restoring) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="bg-card border border-border rounded-xl px-6 py-5 text-center max-w-sm w-full">
          <div className="w-10 h-10 rounded-lg bg-white border border-border flex items-center justify-center mx-auto mb-3 overflow-hidden p-0.5">
            <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain animate-pulse" />
          </div>
          <p className="text-sm font-semibold text-foreground">Restoring your session...</p>
          {restoreAttempt > 1 && (
            <p className="text-xs text-muted-foreground mt-1.5">
              The server is slow to answer. Still trying ({restoreAttempt} of 3).
            </p>
          )}
        </div>
      </div>
    );
  }

  // Every try failed, but not with a 401: the session may still be valid, so the person is not sent to /login.
  if (restoreFailed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="bg-card border border-border rounded-xl p-6 text-center space-y-3 max-w-sm w-full">
          <p className="text-sm font-semibold text-foreground">Can't reach the server right now.</p>
          <p className="text-xs text-muted-foreground">You are still logged in. Try again in a moment.</p>
          <button
            type="button"
            onClick={retryRestore}
            className="text-xs font-semibold text-primary-foreground bg-primary hover:bg-[#00462A] px-4 py-2 rounded-lg transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!role) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const slug = roleToSlug[role];
  const isAtRoot = location.pathname === "/";
  const isOnWrongSection =
    !isAtRoot && !location.pathname.startsWith(`/${slug}`);

  if (isAtRoot) {
    return <Navigate to={roleDefaultPath[role]} replace />;
  }

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden relative bg-background">
      {/* Top-Edge Progress Bar */}
      {isDbLoading && (
        <div className="fixed top-0 left-0 right-0 h-0.5 z-50 bg-emerald-950/20 overflow-hidden">
          <div className="h-full bg-emerald-500 w-full animate-pulse transition-all duration-200" />
        </div>
      )}

      {/* Mobile Top Header */}
      <header className="flex md:hidden items-center justify-between bg-[#0B1F16] border-b border-white/10 px-3 h-14 w-full text-white z-30 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="w-10 h-10 flex items-center justify-center text-emerald-300 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-white overflow-hidden p-0.5">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
            </div>
            <div className="leading-tight">
              <p className="text-white text-xs font-semibold tracking-tight" style={{ fontFamily: "var(--font-heading)" }}>
                AdRIC BEGA
              </p>
              <p className="text-[10px] font-medium text-emerald-300/90">DLSU CCS</p>
            </div>
          </div>
        </div>

        {/* Quick user details and link to account */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold bg-emerald-950/60 text-emerald-200 border border-emerald-500/20 px-2 py-0.5 rounded-md">
            {sessionRoleLabel(role, currentUser?.staffUnit)}
          </span>
          <button
            type="button"
            onClick={() => navigate(`/${slug}/account`)}
            className="w-8 h-8 rounded-full border border-emerald-400/70 overflow-hidden cursor-pointer"
            aria-label="Go to account settings"
          >
            <img
              src={currentUser?.profilePicture || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150"}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </header>

      <Sidebar
        onLogout={() => setRole(null)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Backdrop overlay for mobile menu */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] z-40 md:hidden cursor-pointer"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <main
        className="dashboard-bg flex-1 overflow-auto"
        style={{ minWidth: 0 }}
      >
        <div className="min-h-full max-w-[1440px] mx-auto p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {/* A silent redirect left people unsure where they were; the other role's page is not mounted at all. */}
              {isOnWrongSection ? <NoAccess /> : outlet}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* The bell lists asset events, and the IT Admin has no asset screens. */}
      {role !== "ITAdmin" && <NotificationCenter />}
    </div>
  );
}
