/**
 * Side navigation: the role's tab list, collapse toggle, logout, and the settings dialog (session details).
 * Layer: shared (app shell). Called by layouts/RootLayout.tsx.
 * Calls: state/session.tsx (role, preferences, cookies), state/serverData.tsx (the count of tickets waiting for receipt),
 * state/pendingSignUps.tsx (the IT Admin's count of sign-ups waiting). No api calls.
 * Used by: every role.
 */
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { motion } from "motion/react";
import {
  LogOut, Monitor, Users, Wrench, QrCode,
  BarChart3, ClipboardList, Package,
  ChevronsLeft, ChevronsRight, ClipboardCheck, Settings, ShieldCheck, ArrowLeftRight, ScrollText, LifeBuoy, Database, Upload
} from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import { useSession, roleToSlug, sessionRoleLabel } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { usePendingSignUps } from "@web/state/pendingSignUps";
import type { Role } from "@shared/enums/role";
import { PAGE_TITLES } from "@shared/constants/pageTitles";
import { Button } from "@web/components/ui/button";
import { Separator } from "@web/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@web/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@web/components/ui/tooltip";
import { cn } from "@web/components/ui/utils";

/** Staff tabs only TSG sees: the Secretary shares the Staff view but does no physical steps (the server refuses them). */
const TSG_ONLY_TABS = ["loans", "register"];

const COLLAPSED_W = 68;
const EXPANDED_W = 248;

const roleConfig: Record<Role, {
  nav: { id: string; label: string; icon: React.ElementType }[];
}> = {
  Staff: {
    nav: [
      { id: "overview", label: "Overview", icon: Monitor },
      { id: "register", label: "Register Asset", icon: Package },
      { id: "inventory", label: "Asset Inventory", icon: ClipboardList },
      { id: "repairs", label: "Repairs", icon: Wrench },
      { id: "inspections", label: "Inspections", icon: ClipboardCheck },
      { id: "loans", label: PAGE_TITLES.loans, icon: ArrowLeftRight },
      { id: "qrtags", label: "QR Tags", icon: QrCode },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
      { id: "reference-data", label: PAGE_TITLES.referenceData, icon: Database },
      { id: "import", label: "Import", icon: Upload },
      { id: "tickets", label: "Support Tickets", icon: LifeBuoy },
    ],
  },
  LabHead: {
    nav: [
      { id: "custody", label: "Requests", icon: Users },
      { id: "inventory", label: "Lab Inventory", icon: ClipboardList },
      { id: "health", label: "Analytics", icon: BarChart3 },
      { id: "tickets", label: "Support Tickets", icon: LifeBuoy },
    ],
  },
  Custodian: {
    nav: [
      { id: "myassets", label: "My Loans", icon: Package },
      { id: "available", label: "Available Assets", icon: Monitor },
      { id: "scan", label: "QR Scan", icon: QrCode },
      { id: "report", label: "Send Inspection Report", icon: ClipboardCheck },
      { id: "tickets", label: "Support Tickets", icon: LifeBuoy },
    ],
  },
  AdRICDirector: {
    nav: [
      { id: "overview", label: "Overview", icon: Monitor },
      { id: "inventory", label: "Asset Inventory", icon: Package },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
      { id: "retirement-approvals", label: "Retirement Approvals", icon: ClipboardCheck },
      { id: "reports", label: "Inventory Report", icon: ClipboardList },
      { id: "tickets", label: "Support Tickets", icon: LifeBuoy },
    ],
  },
  ITAdmin: {
    nav: [
      { id: "approvals", label: "Approvals", icon: ShieldCheck },
      { id: "users", label: "Users", icon: Users },
      { id: "inventory", label: "Asset Inventory", icon: Package },
      { id: "activity-log", label: PAGE_TITLES.activityLog, icon: ScrollText },
      { id: "tickets", label: PAGE_TITLES.tickets, icon: LifeBuoy },
    ],
  },
};

/**
 * Shows the signed-in role's navigation. Each entry links to `/<role slug>/<tab id>`;
 * the Repairs entry carries the count of tickets waiting for receipt, and the IT Admin's Approvals entry the
 * count of sign-ups waiting.
 *
 * @param onLogout called by the logout button; RootLayout clears the role
 * @param isMobileOpen whether the drawer is open on a narrow screen
 * @param onCloseMobile closes the drawer after a link is followed on a narrow screen
 */
export function Sidebar({ onLogout, isMobileOpen, onCloseMobile }: { onLogout: () => void; isMobileOpen?: boolean; onCloseMobile?: () => void }) {
  const { role, sidebarCollapsed, setSidebarCollapsed, currentUser } = useSession();
  const { pendingReceiptCount } = useServerData();
  const { users: pendingSignUps } = usePendingSignUps();
  const [showSettings, setShowSettings] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleNavClick = (path: string) => {
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  };

  if (!role) return null;

  const cfg = roleConfig[role];
  const slug = roleToSlug[role];
  const activeTab = location.pathname.split("/").pop() ?? "";
  const collapsed = !isMobile && sidebarCollapsed;

  return (
    <TooltipProvider delayDuration={150}>
      <motion.aside
        aria-label="Main navigation"
        animate={isMobile
          ? { x: isMobileOpen ? 0 : -EXPANDED_W, width: EXPANDED_W }
          : { x: 0, width: collapsed ? COLLAPSED_W : EXPANDED_W }
        }
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        className={cn(
          "flex flex-col h-full flex-shrink-0 overflow-hidden z-50 bg-[#0B1F16] border-r border-white/10 text-slate-200",
          "fixed inset-y-0 left-0 md:relative"
        )}
      >
        {/* Top: brand and collapse toggle */}
        <div className="flex items-center justify-between px-3.5 h-16 border-b border-white/10 flex-shrink-0">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-white overflow-hidden p-0.5">
                <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
              </div>
              <div className="leading-tight overflow-hidden">
                <p className="text-white text-sm font-semibold tracking-tight truncate" style={{ fontFamily: "var(--font-heading)" }}>
                  AdRIC BEGA
                </p>
                <p className="text-[11px] font-medium text-emerald-300/90 truncate">DLSU CCS</p>
              </div>
            </div>
          ) : (
            <div className="mx-auto">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white overflow-hidden p-0.5">
                <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="w-full h-full object-contain" />
              </div>
            </div>
          )}

          {!isMobile && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(!collapsed)}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className={cn(
                    "flex-shrink-0 w-7 h-7 rounded-md flex items-center justify-center transition-colors text-emerald-300 hover:bg-white/10 hover:text-white cursor-pointer",
                    collapsed && "hidden"
                  )}
                >
                  <ChevronsLeft size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Collapse sidebar</TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Expand button when collapsed */}
        {collapsed && !isMobile && (
          <div className="px-2 pt-2.5 flex justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  aria-label="Expand sidebar"
                  className="w-9 h-8 rounded-lg flex items-center justify-center text-emerald-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronsRight size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Active Session card */}
        <div className={cn("px-3 pt-3.5 pb-1 flex-shrink-0", collapsed && "px-2 flex justify-center")}>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => handleNavClick(`/${slug}/account`)}
              className="w-full flex items-center gap-2.5 rounded-lg p-2 text-left bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full border border-emerald-400/70 overflow-hidden flex-shrink-0">
                <img
                  src={currentUser?.profilePicture || (currentUser as any)?.userImg || (currentUser as any)?.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150"}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-xs font-semibold text-white truncate">
                  {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : "System User"}
                </p>
                <p className="text-[11px] text-emerald-300/90 truncate mt-0.5">
                  {sessionRoleLabel(role, currentUser?.staffUnit)}
                </p>
              </div>
            </button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => handleNavClick(`/${slug}/account`)}
                  aria-label="Account settings"
                  className="w-9 h-9 rounded-full border border-emerald-400/70 overflow-hidden flex-shrink-0 cursor-pointer hover:border-emerald-300 transition-colors"
                >
                  <img
                    src={currentUser?.profilePicture || (currentUser as any)?.userImg || (currentUser as any)?.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150"}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="text-xs font-semibold">
                  {currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : "Signed-in user"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {sessionRoleLabel(role, currentUser?.staffUnit)}
                </p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-2.5 pt-3 pb-2 space-y-0.5">
          {!collapsed && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/70 px-2.5 pb-1.5">
              Navigation
            </p>
          )}

          {cfg.nav
            .filter(({ id }) => !(role === "Staff" && TSG_ONLY_TABS.includes(id) && currentUser?.staffUnit !== "TSG"))
            .map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              const alertCount = id === "repairs" ? pendingReceiptCount : id === "approvals" && role === "ITAdmin" ? pendingSignUps.length : 0;
              const hasAlert = alertCount > 0;

              const navBtn = (
                <button
                  type="button"
                  key={id}
                  onClick={() => handleNavClick(`/${slug}/${id}`)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "w-full flex items-center rounded-lg transition-colors duration-150 cursor-pointer relative",
                    collapsed ? "justify-center h-10 px-0" : "gap-2.5 h-9 px-2.5",
                    active
                      ? "bg-emerald-500/18 text-white font-semibold before:content-[''] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r before:bg-emerald-400"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <Icon
                    size={collapsed ? 18 : 16}
                    className={cn("flex-shrink-0", active ? "text-emerald-300" : "text-slate-400")}
                  />

                  {!collapsed && (
                    <span className="flex-1 text-left text-[13px] truncate">
                      {label}
                    </span>
                  )}

                  {!collapsed && hasAlert && (
                    <span className="badge-pulse bg-destructive text-white text-[11px] font-semibold px-1.5 py-0.2 rounded-full flex-shrink-0 tabular-nums">
                      {alertCount}
                    </span>
                  )}

                  {collapsed && hasAlert && (
                    <span className="badge-pulse absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
                  )}
                </button>
              );

              return collapsed ? (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <div>{navBtn}</div>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="flex items-center gap-2">
                    <span>{label}</span>
                    {hasAlert && (
                      <span className="bg-destructive text-white text-[11px] font-semibold px-1.5 rounded-full">
                        {alertCount}
                      </span>
                    )}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <div key={id}>{navBtn}</div>
              );
            })}
        </nav>

        <Separator className="bg-white/10" />

        {/* Preferences and Sign Out */}
        <div className="p-2.5 space-y-1.5 flex-shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={collapsed ? "icon" : "sm"}
                onClick={() => setShowSettings(true)}
                aria-label="Session details and preferences"
                className={cn(
                  "text-slate-300 hover:bg-white/10 hover:text-white",
                  collapsed ? "w-full h-9" : "w-full justify-start gap-2.5 px-2.5 h-9 text-[13px]"
                )}
              >
                <Settings size={15} className="text-slate-400" />
                {!collapsed && <span>Preferences</span>}
              </Button>
            </TooltipTrigger>
            {collapsed && <TooltipContent side="right">Preferences</TooltipContent>}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size={collapsed ? "icon" : "sm"}
                onClick={onLogout}
                aria-label="Sign out"
                className={cn(
                  "text-red-300 hover:bg-red-500/15 hover:text-red-200",
                  collapsed ? "w-full h-9" : "w-full justify-start gap-2.5 px-2.5 h-9 text-[13px]"
                )}
              >
                <LogOut size={15} />
                {!collapsed && <span>Sign Out</span>}
              </Button>
            </TooltipTrigger>
            {collapsed && <TooltipContent side="right">Sign Out</TooltipContent>}
          </Tooltip>
        </div>
      </motion.aside>

      {/* Accessible Session & Preferences Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Settings size={18} className="text-primary" />
              Session &amp; Preferences
            </DialogTitle>
            <DialogDescription>
              Details for your current signed-in DLSU AdRIC BEGA session.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Signed in as</span>
              <span className="font-medium text-foreground truncate" title={currentUser?.email || ""}>
                {currentUser?.email || "Loading..."}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium text-foreground">
                {sessionRoleLabel(role, currentUser?.staffUnit)}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setShowSettings(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
