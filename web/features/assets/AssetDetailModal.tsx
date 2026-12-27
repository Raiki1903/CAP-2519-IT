/**
 * Asset detail modal: one asset's facts, QR tag, remarks, history, and the request forms each role may open from it.
 * Layer: feature component. Called by pages/custodian/CustodianPortal.tsx, pages/lab-head/LabHeadDashboard.tsx, and pages/staff/InventoryPage.tsx
 * (also the Director's and the IT Admin's read-only Asset Inventory).
 * Calls: api/assets.api.ts getAssetHistory(), api/maintenance.api.ts reportIssue() (TSG's flag), features/lookups/useLookups.ts,
 * features/assets/AssetRemarks.tsx (the Remarks section), features/assets/AssetTsgSteps.tsx (Missing, Found, complete a
 * retirement), state/serverData.tsx reloadLoans(), and the loan, return, and repair forms.
 * Used by: Custodian requests, Lab Head custody review, TSG maintenance flagging and Record Return, and every role's remarks.
 */
import { useState, useEffect } from "react";
import { useSession } from "@web/state/session";
import { useServerData, holderLabel, type DisposalDetails } from "@web/state/serverData";
import * as assetsApi from "@web/api/assets.api";
import * as maintenanceApi from "@web/api/maintenance.api";
import { otherIssueTypeId, useFormLookups } from "@web/features/lookups/useLookups";
import {
  Wrench, CornerUpLeft, Printer,
  Tag, MapPin, Building2, Calendar, Activity, Bookmark, Clock, Wallet, TrendingDown
} from "lucide-react";
import { AssetImagePlaceholder } from "./AssetImagePlaceholder";
import { AssetStatusBadge, AssetTagBadge } from "./assetBadges";
import { AssetTsgSteps } from "./AssetTsgSteps";
import { AssetRemarks } from "./AssetRemarks";
import { ReturnForm } from "@web/features/returns/ReturnForm";
import { RepairForm } from "@web/features/repairs/RepairForm";
import { LoanForm } from "@web/features/loans/LoanForm";
import { Alert, AlertDescription, AlertTitle } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@web/components/ui/dialog";
import { Separator } from "@web/components/ui/separator";
import { cn } from "@web/components/ui/utils";
import { QRCodeSVG } from "qrcode.react";
import type { AssetHistoryEvent, AssetListItem, PersonRef } from "@shared/types/assets";
import { ASSET_CONDITION_LABELS, type AssetCondition } from "@shared/enums/assetCondition";

/** Who did a history step, as this viewer may see them. */
function actorLabel(actor: PersonRef): string {
  return "userId" in actor ? actor.name : "Not shown";
}

/** A peso amount, in the format the Director's Inventory Report also uses. */
function peso(amount: number): string {
  return `PHP ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * The asset shape every asset list hands to this modal and to the four request forms.
 * `id` is the asset tag (for example CITe4D-0004), not the database id.
 */
export interface AssetDetail {
  id: string;
  name: string;
  serial?: string;
  manufacturer?: string;
  category: string;
  funding?: string;
  /** The owning project, or null or missing for none. */
  project?: AssetListItem["project"];
  acquisitionValue?: AssetListItem["acquisitionValue"];
  /** By straight-line depreciation; null when acquisitionValue or procured is missing. */
  presentValue?: AssetListItem["presentValue"];
  usefulLifeYears?: AssetListItem["usefulLifeYears"];
  procured?: string;
  warranty?: string;
  location?: string;
  currentLocation?: string;
  lab?: string;
  /** One of the six asset statuses, for example "ON_LOAN". */
  status: string;
  statusLabel?: string;
  /** The newest TSG inspection's condition, or null when TSG never inspected it. */
  condition?: string | null;
  healthScore?: number | null;
  isOverdue?: boolean;
  assetCondition?: string;
  custodian?: string;
  /** The holder's user id, when the server sends their name. (issue #32) */
  custodianId?: number;
  custodianHidden?: boolean;
  disposalId?: string;
  disposalDetails?: DisposalDetails;
  description?: string;
  image?: string;
  specs?: string;
}

type FormView = "detail" | "return" | "repair" | "loan";

const VIEW_TITLES: Record<FormView, string | null> = {
  detail: null,
  return: "Return Asset",
  repair: "Request Repair",
  loan: "Request a Loan",
};

interface Props {
  asset: AssetDetail | null;
  onClose: () => void;
}

/**
 * Shows one asset, with its current custodian under the name and its asset history, and switches between its detail view and the request forms.
 * The buttons depend on role and status: a Custodian can request a loan (Available),
 * a repair or return (On Loan); Staff can send it to maintenance, and record its return
 * when it is On Loan or Overdue; a Lab Head sees the details and the history, with no buttons. Calls assetsApi.getAssetHistory() and
 * reloads the shared loan list (reloadLoans) when it opens.
 *
 * @param asset the asset to show, or null for a closed modal. It is shown as passed, the row of the list it
 *   was opened from, until the shared list reloads (for example after a form here saves); from then on the
 *   copy from useServerData() is shown, so the modal reflects the save.
 * @param onClose called when the modal closes, including after a form succeeds
 */
export function AssetDetailModal({ asset: propAsset, onClose }: Props) {
  const { role, currentUser } = useSession();
  const { assets, assetsVersion, syncFromDb, dbLoans, reloadLoans } = useServerData();
  const { lookups } = useFormLookups();
  const [flagError, setFlagError] = useState<string | null>(null);
  // The shared list can be older than the page's own list, so its copy is used only once it reloaded after
  // this asset was opened. Until then the modal shows the same status as the row that was clicked. (issue #89)
  const [openedUnder, setOpenedUnder] = useState({ tag: propAsset?.id, version: assetsVersion });
  if (openedUnder.tag !== propAsset?.id) setOpenedUnder({ tag: propAsset?.id, version: assetsVersion });
  const openedVersion = openedUnder.tag === propAsset?.id ? openedUnder.version : assetsVersion;
  const reloadedCopy = propAsset && assetsVersion > openedVersion ? assets.find(a => a.id === propAsset.id) : undefined;
  const asset = propAsset ? (reloadedCopy || propAsset) : null;

  // The server refuses a second loan request while one waits for approval or for release, so the
  // request buttons are swapped for a notice instead of leading to that refusal. (H-05)
  const isPendingFor = (r: any) => !!asset && r.assetId === asset.id && ["pending", "pending release"].includes(String(r.status).toLowerCase());
  const pendingLoan = dbLoans.find(isPendingFor);
  const pendingRequest = pendingLoan
    ? { kind: "loan", requesterId: pendingLoan.borrower_id, requesterName: pendingLoan.borrower }
    : null;
  const isOwnPendingRequest = !!pendingRequest && currentUser?.userId === pendingRequest.requesterId;
  // The Return button shows only on an asset the Custodian holds, matched by user id as My Assets matches it
  // (issue #32). The server sends a Custodian no other holder's id, so this matches only their own assets. Repair stays for all.
  const holdsThisAsset = !!asset && !!currentUser && asset.custodianId === currentUser.userId;
  // TSG record a return straight from here, with no request needed, as a walk-in return. Only on an asset that is out:
  // Overdue is On Loan past its due date. The server lets only TSG receive a return, so the button is theirs alone. (issue #99)
  const isOnLoan = !!asset && (asset.status === "ON_LOAN" || asset.isOverdue);
  const canRecordReturn = role === "Staff" && currentUser?.staffUnit === "TSG" && isOnLoan;
  const [view, setView] = useState<FormView>("detail");

  const [historyEvents, setHistoryEvents] = useState<AssetHistoryEvent[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const fetchAssetHistory = async (assetTag: string) => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const data = await assetsApi.getAssetHistory(assetTag);
      if (data.success) {
        setHistoryEvents(data.events || []);
      } else {
        setHistoryError(data.error || "Failed to load the asset history.");
      }
    } catch (err: any) {
      setHistoryError(err.message || "Failed to load the asset history.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const resetAndClose = () => {
    setView("detail");
    setFlagError(null);
    onClose();
  };
  const goBack = () => setView("detail");

  // The history loads as soon as the modal opens, so the detail screen can show it.
  useEffect(() => {
    if (asset?.id) {
      fetchAssetHistory(asset.id);
    } else {
      setHistoryEvents([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset?.id]);

  // The pending-request notice reads the shared loan list, which can be older than the list this asset was
  // opened from: a loan approved since would still show "Your request is pending". One reload per opened asset. (issue #89)
  useEffect(() => {
    if (propAsset?.id) {
      reloadLoans().catch(() => { });
    }
  }, [propAsset?.id, reloadLoans]);

  // Reset form view whenever a different asset opens.
  useEffect(() => {
    setView("detail");
    setFlagError(null);
  }, [propAsset?.id]);

  // Every step, newest first, for the history on the detail screen.
  const newestFirstEvents = [...historyEvents].reverse();

  // TSG flags an asset for maintenance: a ticket in Pending Receipt with the "Other" issue type. TSG then receives the
  // asset from the Repairs page, where the loan (if any) ends. The server's refusal is shown under the button.
  const handleDirectMaintenance = async () => {
    if (!asset) return;
    setFlagError(null);
    const issueTypeId = otherIssueTypeId(lookups);
    if (issueTypeId === null) {
      setFlagError("The issue types could not be loaded. Please try again.");
      return;
    }
    try {
      const data = await maintenanceApi.reportIssue(asset.id, {
        issueTypeId,
        issueDescription: `Flagged for maintenance by ${currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : "TSG"}.`,
      });
      if (!data.success) {
        setFlagError(data.error || "The ticket could not be filed. Please try again.");
        return;
      }
      await syncFromDb();
      resetAndClose();
    } catch (err: any) {
      setFlagError(err?.message || "The server could not be reached. Please try again.");
    }
  };

  // A custodian never sees who filed someone else's request, only that one exists. (D2)
  const requestPendingTile = (
    <Button
      type="button"
      variant="outline"
      disabled
      title={isOwnPendingRequest
        ? `Your ${pendingRequest?.kind} request for this asset is waiting for a decision.`
        : "Another user already has a pending request for this asset."}
      className="w-full min-h-11 py-3 px-4 gap-2 text-muted-foreground"
    >
      <Clock className="size-4" aria-hidden="true" />
      <span>{isOwnPendingRequest ? "Your request is pending" : "Requested by another user"}</span>
    </Button>
  );

  // The newest TSG inspection's condition; an asset TSG never inspected says so instead of guessing one.
  const conditionKey = asset?.condition ?? asset?.assetCondition;
  const descriptiveCond = conditionKey
    ? ASSET_CONDITION_LABELS[conditionKey as AssetCondition] ?? conditionKey.replace(/_/g, " ")
    : "Not inspected yet";

  // TODO(H-13): the reloaded copy's type (serverData's Asset) does not declare these, though the server sends them.
  const project = asset && "project" in asset ? asset.project : null;
  const acquisitionValue = asset && "acquisitionValue" in asset ? asset.acquisitionValue : null;
  const presentValueAmount = asset && "presentValue" in asset ? asset.presentValue : null;
  const usefulLifeYears = asset && "usefulLifeYears" in asset ? asset.usefulLifeYears : null;

  const metaRows: { icon: typeof Tag; label: string; value: string; hint?: string; tabular?: boolean }[] = asset ? [
    { icon: Tag, label: "Serial No.", value: asset.serial ?? "-", tabular: true },
    { icon: Tag, label: "Property Tag", value: asset.id, tabular: true },
    { icon: Building2, label: "Funding Source", value: asset.funding || "DOST" },
    { icon: Bookmark, label: "Owning Project", value: project ? `${project.code}: ${project.name}` : "None" },
    { icon: Activity, label: "Condition", value: descriptiveCond },
    { icon: MapPin, label: "Campus", value: asset.location ?? "-" },
    { icon: MapPin, label: "Current Location", value: asset.currentLocation ?? asset.location ?? "-" },
    { icon: Building2, label: "Lab", value: asset.lab ?? "-" },
    { icon: Wallet, label: "Acquisition Value", value: acquisitionValue !== null ? peso(acquisitionValue) : "-", tabular: true },
    {
      icon: TrendingDown,
      label: "Present Value",
      value: presentValueAmount !== null ? peso(presentValueAmount) : "-",
      hint: usefulLifeYears !== null ? `Straight-line, ${usefulLifeYears}-year life` : undefined,
      tabular: true,
    },
    { icon: Calendar, label: "Procured", value: asset.procured ?? "-", tabular: true },
    { icon: Calendar, label: "Warranty Exp.", value: asset.warranty ?? "-", tabular: true },
  ] : [];

  const serviceRemarks =
    (asset as any)?.remarks ||
    (asset as any)?.tsgRemarks ||
    (asset as any)?.itsRemarks ||
    asset?.description ||
    "";

  return (
    <Dialog open={!!asset} onOpenChange={(open) => { if (!open) resetAndClose(); }}>
      {asset && (
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          {/* Persistent header */}
          <DialogHeader className="px-6 pt-5 pb-4 pr-12 border-b border-border text-left shrink-0 gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <AssetTagBadge tag={asset.id} />
              {view === "detail" && (
                <>
                  <Badge variant="outline">{asset.category}</Badge>
                  <AssetStatusBadge status={asset.status} />
                </>
              )}
            </div>
            <DialogTitle className="text-lg font-semibold leading-snug text-foreground break-words">
              {VIEW_TITLES[view] ? `${VIEW_TITLES[view]}: ${asset.name}` : asset.name}
            </DialogTitle>
            {view === "detail" ? (
              <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {asset.manufacturer && <span>Manufacturer: {asset.manufacturer}</span>}
                <span>
                  Custodian: <span className="font-medium text-foreground">{holderLabel(asset.custodian, asset.custodianHidden)}</span>
                </span>
              </DialogDescription>
            ) : (
              <DialogDescription className="text-xs text-muted-foreground">
                Property tag {asset.id}
              </DialogDescription>
            )}
          </DialogHeader>

          {/* Scrollable body */}
          <div className="px-6 py-5 overflow-y-auto flex-1">
            {view === "detail" && (
              <div className="flex flex-col gap-5">
                {/* Image and metadata */}
                <div className={cn("flex flex-wrap gap-5", asset.status === "RETIRED" && "opacity-75")}>
                  <div className="w-36 rounded-lg overflow-hidden border border-border shrink-0">
                    <AssetImagePlaceholder category={asset.category} aspectRatio="4/3" imageUrl={asset.image || (asset as any).image_url} />
                  </div>
                  <div className="flex-1 min-w-[16rem] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 content-start">
                    {metaRows.map(({ icon: Icon, label, value, hint, tabular }) => (
                      <div key={label} className="min-w-0">
                        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </p>
                        <p
                          className={cn("text-sm font-medium text-foreground truncate mt-0.5", tabular && "tabular-nums")}
                          title={value}
                        >
                          {value}
                        </p>
                        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Retirement details */}
                {asset.status === "RETIRED" && (
                  <Alert variant="destructive">
                    <AlertTitle>Asset Retired</AlertTitle>
                    <AlertDescription className="flex flex-col gap-2">
                      <p>This hardware unit has been permanently retired and is no longer in service.</p>
                      {asset.disposalDetails && (
                        <div className="pt-2 border-t border-destructive/20 flex flex-col gap-1 font-mono text-xs tabular-nums">
                          <p><span className="font-semibold">Retirement ID:</span> {asset.disposalId}</p>
                          <p><span className="font-semibold">Retired By:</span> {asset.disposalDetails.decommissionedBy ?? "Not shown"}</p>
                          <p><span className="font-semibold">Last Custodian:</span> {asset.disposalDetails.lastCustodian ?? "Not shown"}</p>
                          <p><span className="font-semibold">Pathway:</span> {asset.disposalDetails.disposalPathway}</p>
                          <p><span className="font-semibold">Justification:</span> {asset.disposalDetails.breakdownReasons}</p>
                        </div>
                      )}
                      {asset.disposalId && (role === "Staff" || role === "AdRICDirector") && (
                        <div className="pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="bg-card"
                            onClick={() => window.open(`/retirements/${asset.disposalId!.replace(/^RET-/, "")}/record`, "_blank")}
                          >
                            <Printer className="size-4" aria-hidden="true" />
                            Print Retirement Record
                          </Button>
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                )}

                <Separator />

                {/* Staff service remarks */}
                <section className="flex flex-col gap-1.5">
                  <h3 className="text-sm font-semibold text-foreground">Staff Service Remarks</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {serviceRemarks || "No remarks recorded"}
                  </p>
                </section>

                <Separator />

                {/* Remarks, for every role: the server says who may add and who may delete each one. */}
                <AssetRemarks assetTag={asset.id} />

                <Separator />

                {/* The asset's history, always shown */}
                <section className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold text-foreground">Asset History</h3>
                  <div className="max-h-56 overflow-y-auto divide-y divide-border text-xs text-muted-foreground">
                    {loadingHistory ? (
                      <p className="py-2">Loading history...</p>
                    ) : historyError ? (
                      <Alert variant="destructive">
                        <AlertDescription>{historyError}</AlertDescription>
                      </Alert>
                    ) : newestFirstEvents.length === 0 ? (
                      <p className="py-2">Nothing recorded yet.</p>
                    ) : (
                      newestFirstEvents.map((e, idx) => (
                        <div key={idx} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1">
                          <div className="flex justify-between items-start gap-3">
                            <span className="text-foreground">
                              {e.label}
                              {e.actor ? <>: <span className="font-medium">{actorLabel(e.actor)}</span></> : null}
                            </span>
                            <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                              {new Date(e.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                            </span>
                          </div>
                          {e.details && (
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {e.details}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Action panel conditional rendering */}
                {asset.status !== "RETIRED" && (role === "Staff" || role === "Custodian") && (
                  <>
                    <Separator />

                    {/* QR tag, Staff only */}
                    {role === "Staff" && (
                      <div className="flex items-center gap-4 bg-muted/40 border border-border rounded-lg p-3">
                        <div className="bg-card p-1.5 rounded-md border border-border shrink-0">
                          <QRCodeSVG
                            value={`https://adric.dlsu.edu.ph/assets/${asset.id}`}
                            size={72}
                            level="H"
                            includeMargin={true}
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <p className="text-sm font-semibold text-foreground">QR Tag</p>
                          <p className="text-xs text-muted-foreground">Direct link for label printing and scanning:</p>
                          <code className="font-mono text-xs text-primary select-all bg-card px-2 py-1 rounded border border-border truncate block">
                            https://adric.dlsu.edu.ph/assets/{asset.id}
                          </code>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-foreground">Asset Actions</h3>
                      {pendingRequest && role !== "Custodian" && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Clock className="size-4 shrink-0" aria-hidden="true" />
                          <span>
                            Pending {pendingRequest.kind} request from <span className="font-medium text-foreground">{pendingRequest.requesterName}</span>
                          </span>
                        </p>
                      )}

                      <div className="w-full">
                        {asset.status === "AVAILABLE" ? (
                          <div className="flex flex-col gap-2.5">
                            {/* Request Loan */}
                            {role === "Custodian" && pendingRequest && requestPendingTile}
                            {role === "Custodian" && !pendingRequest && (
                              <Button
                                type="button"
                                className="w-full min-h-11 gap-2"
                                onClick={() => setView("loan")}
                              >
                                <Bookmark className="size-4" aria-hidden="true" />
                                Request Loan
                              </Button>
                            )}

                            {/* Staff direct maintenance */}
                            {role === "Staff" && currentUser?.staffUnit === "TSG" && (
                              <div className="flex flex-col gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="w-full min-h-11 gap-2 border-warning/40 text-warning-subtle-foreground hover:bg-warning-subtle"
                                  onClick={handleDirectMaintenance}
                                >
                                  <Wrench className="size-4" aria-hidden="true" />
                                  Flag for Maintenance
                                </Button>
                                {flagError && (
                                  <Alert variant="destructive">
                                    <AlertDescription>{flagError}</AlertDescription>
                                  </Alert>
                                )}
                              </div>
                            )}
                          </div>
                        ) : asset.status === "MAINTENANCE" ? (
                          <Alert variant="warning">
                            <Wrench className="size-4" aria-hidden="true" />
                            <AlertTitle>Asset Under Maintenance</AlertTitle>
                            <AlertDescription>
                              Staff are currently servicing this unit. Repair requests and returns are unavailable until maintenance is completed and the asset is handed back.
                            </AlertDescription>
                          </Alert>
                        ) : (
                          <div className={cn("grid gap-2.5", (role === "Custodian" && holdsThisAsset) || canRecordReturn ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
                            {/* Request Repair (Form) */}
                            {role === "Custodian" && (
                              <Button
                                type="button"
                                variant="outline"
                                className="w-full min-h-11 gap-2 border-warning/40 text-warning-subtle-foreground hover:bg-warning-subtle"
                                onClick={() => setView("repair")}
                              >
                                <Wrench className="size-4" aria-hidden="true" />
                                Request Repair
                              </Button>
                            )}

                            {/* Direct Send to Maintenance */}
                            {role === "Staff" && currentUser?.staffUnit === "TSG" && (
                              <div className="flex flex-col gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="w-full min-h-11 gap-2 border-warning/40 text-warning-subtle-foreground hover:bg-warning-subtle"
                                  onClick={handleDirectMaintenance}
                                >
                                  <Wrench className="size-4" aria-hidden="true" />
                                  Flag for Maintenance
                                </Button>
                                {flagError && (
                                  <Alert variant="destructive">
                                    <AlertDescription>{flagError}</AlertDescription>
                                  </Alert>
                                )}
                              </div>
                            )}

                            {/* Record Return, Staff, on an asset that is out */}
                            {canRecordReturn && (
                              <Button
                                type="button"
                                className="w-full min-h-11 gap-2"
                                onClick={() => setView("return")}
                              >
                                <CornerUpLeft className="size-4" aria-hidden="true" />
                                Record Return
                              </Button>
                            )}

                            {/* Return Asset, only for the asset's holder */}
                            {role === "Custodian" && holdsThisAsset && (
                              <Button
                                type="button"
                                className="w-full min-h-11 gap-2"
                                onClick={() => setView("return")}
                              >
                                <CornerUpLeft className="size-4" aria-hidden="true" />
                                Return Asset
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      {role === "Staff" && currentUser?.staffUnit === "TSG" && <AssetTsgSteps asset={asset} />}
                    </div>
                  </>
                )}
              </div>
            )}

            {view === "return" && (
              <ReturnForm asset={asset} onBack={goBack} onClose={resetAndClose} />
            )}

            {view === "repair" && (
              <RepairForm asset={asset} onBack={goBack} onClose={resetAndClose} />
            )}

            {view === "loan" && (
              <LoanForm asset={asset} onBack={goBack} onClose={resetAndClose} />
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
