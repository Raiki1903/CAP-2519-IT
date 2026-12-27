/**
 * Signed-in frame: sidebar, mobile header, loading bar, page transition, and the notification bell.
 * Layer: shared (app shell). Called by app/routes.tsx for every route except login, sign-up, and not found.
 * Calls: state/session.tsx, state/serverData.tsx, layouts/Sidebar.tsx, components/ui/button.tsx, components/ui/badge.tsx, features/notifications/NotificationCenter.tsx, pages/NoAccess.tsx.
 * Used by: every role.
 */
import { useState } from "react";
import { useOutlet, Navigate, useLocation, useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { Menu } from "lucide-react";
import { useSession, roleToSlug, roleDefaultPath, sessionRoleLabel } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { Sidebar } from "./Sidebar";
import { NotificationCenter } from "@web/features/notifications/NotificationCenter";
import { NoAccess } from "@web/pages/NoAccess";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";

function getUserInitials(firstName?: string, lastName?: string): string {
  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.trim().toUpperCase();
  return initials || "U";
}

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
        <div className="bg-card border border-border rounded-xl px-6 py-5 text-center max-w-sm w-full shadow-sm flex flex-col items-center gap-3">
          <div className="size-10 rounded-lg bg-card border border-border flex items-center justify-center overflow-hidden p-1">
            <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">Restoring your session...</p>
            {restoreAttempt > 1 && (
              <p className="text-xs text-muted-foreground">
                The server is slow to answer. Still trying ({restoreAttempt} of 3).
              </p>
            )}
          </div>
          <div
            role="status"
            aria-label="Restoring session"
            className="h-1 w-24 rounded-full bg-muted overflow-hidden"
          >
            <div className="size-full bg-primary loading-bar-indicator" />
          </div>
        </div>
      </div>
    );
  }

  // Every try failed, but not with a 401: the session may still be valid, so the person is not sent to /login.
  if (restoreFailed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="bg-card border border-border rounded-xl p-6 text-center flex flex-col items-center gap-3 max-w-sm w-full shadow-sm">
          <p className="text-sm font-semibold text-foreground">Cannot reach the server right now.</p>
          <p className="text-xs text-muted-foreground">You are still logged in. Try again in a moment.</p>
          <Button type="button" size="sm" onClick={retryRestore}>
            Retry
          </Button>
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

  const userInitials = getUserInitials(currentUser?.firstName, currentUser?.lastName);

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-x-clip relative bg-background">
      {/* Top-edge loading indicator */}
      {isDbLoading && (
        <div
          role="status"
          aria-label="Loading data"
          className="fixed top-0 left-0 right-0 h-0.5 z-50 bg-primary/15 overflow-hidden"
        >
          <div className="size-full bg-primary loading-bar-indicator" />
        </div>
      )}

      {/* Mobile top header */}
      <header className="flex md:hidden items-center justify-between bg-sidebar border-b border-sidebar-border px-3 h-14 w-full text-sidebar-foreground z-30 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="min-h-11 min-w-11 flex items-center justify-center text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sidebar-ring focus-visible:outline-offset-2 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 rounded-lg flex items-center justify-center bg-card overflow-hidden p-0.5 shrink-0">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="font-heading text-sm font-semibold text-sidebar-accent-foreground truncate">
                AdRIC BEGA
              </p>
              <p className="text-xs font-medium text-sidebar-muted truncate">DLSU CCS</p>
            </div>
          </div>
        </div>

        {/* Quick user details and link to account */}
        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className="bg-sidebar-accent text-sidebar-accent-foreground border-sidebar-border"
          >
            {sessionRoleLabel(role, currentUser?.staffUnit)}
          </Badge>
          <button
            type="button"
            onClick={() => navigate(`/${slug}/account`)}
            className="min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-sidebar-accent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sidebar-ring focus-visible:outline-offset-2 cursor-pointer"
            aria-label="Go to account settings"
          >
            <span className="size-8 rounded-full border border-sidebar-primary/60 overflow-hidden flex items-center justify-center bg-sidebar-primary text-sidebar-primary-foreground text-xs font-semibold">
              {currentUser?.profilePicture ? (
                <img
                  src={currentUser.profilePicture}
                  alt="Profile"
                  className="size-full object-cover"
                />
              ) : (
                userInitials
              )}
            </span>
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
          className="fixed inset-0 bg-overlay backdrop-blur-[2px] z-40 md:hidden cursor-pointer"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <main className="dashboard-bg flex-1 overflow-auto min-w-0">
        <div className="min-h-full max-w-[1440px] mx-auto p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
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
