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
  LogOut,
  Monitor,
  Users,
  Wrench,
  QrCode,
  BarChart3,
  ClipboardList,
  Package,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  Settings,
  ShieldCheck,
  ArrowLeftRight,
  ScrollText,
  LifeBuoy,
  Database,
  Upload,
} from "lucide-react";
import dlsuCcsLogo from "@web/assets/dlsu-ccs-logo.jpg";
import { useSession, roleToSlug, sessionRoleLabel } from "@web/state/session";
import { useServerData } from "@web/state/serverData";
import { usePendingSignUps } from "@web/state/pendingSignUps";
import type { Role } from "@shared/enums/role";
import { PAGE_TITLES } from "@shared/constants/pageTitles";
import { Badge } from "@web/components/ui/badge";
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
  TooltipTrigger,
} from "@web/components/ui/tooltip";
import { cn } from "@web/components/ui/utils";

/** Staff tabs only TSG sees: the Secretary shares the Staff view but does no physical steps (the server refuses them). */
const TSG_ONLY_TABS = ["loans", "register"];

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
      { id: "retirement-approvals", label: "Retirement/Disposal Approvals", icon: ClipboardCheck },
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

function getUserInitials(firstName?: string, lastName?: string): string {
  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.trim().toUpperCase();
  return initials || "U";
}

function getUserAvatarSrc(user: unknown): string | undefined {
  if (!user || typeof user !== "object") return undefined;
  const record = user as { profilePicture?: string; userImg?: string; avatarUrl?: string };
  return record.profilePicture || record.userImg || record.avatarUrl || undefined;
}

/**
 * Shows the signed-in role's navigation. Each entry links to `/<role slug>/<tab id>`;
 * the Repairs entry carries the count of tickets waiting for receipt, and the IT Admin's Approvals entry the
 * count of sign-ups waiting.
 *
 * @param onLogout called by the logout button; RootLayout clears the role
 * @param isMobileOpen whether the drawer is open on a narrow screen
 * @param onCloseMobile closes the drawer after a link is followed on a narrow screen
 */
export function Sidebar({
  onLogout,
  isMobileOpen,
  onCloseMobile,
}: {
  onLogout: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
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
  const avatarSrc = getUserAvatarSrc(currentUser);
  const userInitials = getUserInitials(currentUser?.firstName, currentUser?.lastName);
  const displayName = currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : "Signed-in user";
  const roleLabel = sessionRoleLabel(role, currentUser?.staffUnit);

  const rowHeightClass = isMobile ? "h-11" : "h-9";
  const sidebarFocusClass =
    "focus-visible:outline-2 focus-visible:outline-sidebar-ring focus-visible:outline-offset-2";

  const avatarContent = avatarSrc ? (
    <img src={avatarSrc} alt="Profile" className="size-full object-cover" />
  ) : (
    <span
      aria-hidden="true"
      className="size-full flex items-center justify-center bg-sidebar-primary text-sidebar-primary-foreground text-xs font-semibold select-none"
    >
      {userInitials}
    </span>
  );

  const preferencesButton = (
    <Button
      variant="ghost"
      size={collapsed ? "icon" : "sm"}
      onClick={() => setShowSettings(true)}
      aria-label="Session details and preferences"
      className={cn(
        "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring",
        rowHeightClass,
        collapsed ? "w-full px-0" : "w-full justify-start gap-2 px-3 text-sm font-normal",
      )}
    >
      <Settings className="size-4 shrink-0 text-sidebar-muted" strokeWidth={1.75} aria-hidden="true" />
      {!collapsed && <span>Preferences</span>}
    </Button>
  );

  const signOutButton = (
    <Button
      variant="ghost"
      size={collapsed ? "icon" : "sm"}
      onClick={onLogout}
      aria-label="Sign out"
      className={cn(
        "text-sidebar-foreground hover:bg-destructive/20 hover:text-destructive-subtle focus-visible:outline-sidebar-ring",
        rowHeightClass,
        collapsed ? "w-full px-0" : "w-full justify-start gap-2 px-3 text-sm font-normal",
      )}
    >
      <LogOut className="size-4 shrink-0 text-sidebar-muted" strokeWidth={1.75} aria-hidden="true" />
      {!collapsed && <span>Sign Out</span>}
    </Button>
  );

  const railContent = (
    <>
      {/* Top: brand and collapse toggle */}
      <div className="flex items-center justify-between px-3 h-16 border-b border-sidebar-border shrink-0">
        {!collapsed ? (
          <div className="flex items-center gap-2 overflow-hidden min-w-0">
            <div className="size-8 rounded-lg flex items-center justify-center shrink-0 bg-card overflow-hidden p-0.5">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
            </div>
            <div className="leading-tight overflow-hidden min-w-0">
              <p className="font-heading text-sm font-semibold text-sidebar-accent-foreground truncate">
                AdRIC BEGA
              </p>
              <p className="text-xs font-medium text-sidebar-muted truncate">DLSU CCS</p>
            </div>
          </div>
        ) : (
          <div className="mx-auto">
            <div className="size-8 rounded-lg flex items-center justify-center bg-card overflow-hidden p-0.5">
              <img src={dlsuCcsLogo} alt="DLSU CCS logo" className="size-full object-contain" />
            </div>
          </div>
        )}

        {!isMobile && !collapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                className={cn(
                  "shrink-0 size-8 rounded-md flex items-center justify-center transition-colors duration-150 text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer",
                  sidebarFocusClass,
                )}
              >
                <ChevronsLeft className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && !isMobile && (
        <div className="px-3 pt-3 flex justify-center shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                className={cn(
                  "w-full h-9 rounded-lg flex items-center justify-center text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors duration-150 cursor-pointer",
                  sidebarFocusClass,
                )}
              >
                <ChevronsRight className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Active session card */}
      <div className={cn("px-3 pt-3 pb-1 shrink-0", collapsed && "flex justify-center")}>
        {!collapsed ? (
          <button
            type="button"
            onClick={() => handleNavClick(`/${slug}/account`)}
            className={cn(
              "w-full flex items-center gap-2 rounded-lg p-2 text-left bg-sidebar-accent/40 hover:bg-sidebar-accent border border-sidebar-border transition-colors duration-150 cursor-pointer",
              sidebarFocusClass,
            )}
          >
            <div className="size-9 rounded-full border border-sidebar-primary/60 overflow-hidden shrink-0">
              {avatarContent}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-medium text-sidebar-accent-foreground truncate">
                {displayName}
              </p>
              <p className="text-xs text-sidebar-muted truncate mt-0.5">
                {roleLabel}
              </p>
            </div>
          </button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => handleNavClick(`/${slug}/account`)}
                aria-label={`Account settings for ${displayName}`}
                className={cn(
                  "size-9 rounded-full border border-sidebar-primary/60 overflow-hidden shrink-0 cursor-pointer hover:border-sidebar-primary transition-colors duration-150",
                  sidebarFocusClass,
                )}
              >
                {avatarContent}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p className="text-xs font-medium text-tooltip-foreground">{displayName}</p>
              <p className="text-xs text-tooltip-muted">{roleLabel}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-3 pt-3 pb-2 flex flex-col gap-1">
        {!collapsed && (
          <p className="text-xs font-medium text-sidebar-muted px-3 pb-1">
            Navigation
          </p>
        )}

        {cfg.nav
          .filter(({ id }) => !(role === "Staff" && TSG_ONLY_TABS.includes(id) && currentUser?.staffUnit !== "TSG"))
          .map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const alertCount =
              id === "repairs"
                ? pendingReceiptCount
                : id === "approvals" && role === "ITAdmin"
                  ? pendingSignUps.length
                  : 0;
            const hasAlert = alertCount > 0;

            const navButton = (
              <button
                type="button"
                key={id}
                onClick={() => handleNavClick(`/${slug}/${id}`)}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? (hasAlert ? `${label} (${alertCount} pending)` : label) : undefined}
                className={cn(
                  "w-full flex items-center rounded-lg transition-colors duration-150 cursor-pointer",
                  rowHeightClass,
                  collapsed ? "justify-center px-0" : "gap-2 px-3",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium ring-1 ring-inset ring-sidebar-border"
                    : "text-sidebar-foreground/85 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
                  sidebarFocusClass,
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    active ? "text-sidebar-primary" : "text-sidebar-muted",
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />

                {!collapsed && (
                  <span className="flex-1 text-left text-sm truncate">
                    {label}
                  </span>
                )}

                {!collapsed && hasAlert && (
                  <Badge variant="destructive" className="shrink-0">
                    {alertCount}
                  </Badge>
                )}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>{navButton}</TooltipTrigger>
                  <TooltipContent side="right" className="flex items-center gap-2">
                    <span>{label}</span>
                    {hasAlert && (
                      <Badge variant="destructive" className="shrink-0">
                        {alertCount}
                      </Badge>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return navButton;
          })}
      </nav>

      <Separator className="bg-sidebar-border" />

      {/* Preferences and Sign Out */}
      <div className="p-3 flex flex-col gap-1 shrink-0">
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{preferencesButton}</TooltipTrigger>
            <TooltipContent side="right">Preferences</TooltipContent>
          </Tooltip>
        ) : (
          preferencesButton
        )}

        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{signOutButton}</TooltipTrigger>
            <TooltipContent side="right">Sign Out</TooltipContent>
          </Tooltip>
        ) : (
          signOutButton
        )}
      </div>
    </>
  );

  const asideClasses = cn(
    "flex flex-col h-full shrink-0 overflow-hidden z-50 bg-sidebar border-r border-sidebar-border text-sidebar-foreground",
    "fixed inset-y-0 left-0 md:relative",
    isMobile ? "w-[248px]" : collapsed ? "w-[68px]" : "w-[248px]",
  );

  return (
    <>
      {isMobile ? (
        <motion.aside
          aria-label="Main navigation"
          initial={false}
          animate={{ x: isMobileOpen ? 0 : -EXPANDED_W }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={asideClasses}
        >
          {railContent}
        </motion.aside>
      ) : (
        <aside aria-label="Main navigation" className={asideClasses}>
          {railContent}
        </aside>
      )}

      {/* Accessible Session & Preferences Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Settings className="size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
              Session &amp; Preferences
            </DialogTitle>
            <DialogDescription>
              Details for your current signed-in DLSU AdRIC BEGA session.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-border bg-muted/50 p-4 flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Signed in as</span>
              <span className="font-medium text-foreground truncate" title={currentUser?.email || ""}>
                {currentUser?.email || "Loading..."}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium text-foreground">{roleLabel}</span>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setShowSettings(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
