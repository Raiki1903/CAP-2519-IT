/**
 * Custodian screen: My Loans, Available Assets, QR Scan, and the condition report form, one tab at a time.
 * Layer: page. Called by app/routes.tsx at /custodian/* (the tab comes from the URL).
 * Calls: api/assets.api.ts listAssets(), api/inspections.api.ts submitInspectionRaw(), api/maintenance.api.ts reportIssue(),
 * features/lookups/useLookups.ts, features/assets/AssetDetailModal.tsx, features/assets/assetSearch.ts,
 * state/serverData.tsx (assets, syncFromDb).
 * Used by: Custodian.
 */
import { useState, useRef, useEffect } from "react";
import jsQR from "jsqr";
import { Camera, Package, CheckCircle, AlertTriangle, AlertCircle, Upload, X, Send, Loader, Zap, LayoutGrid, List, Search } from "lucide-react";
import { AssetImagePlaceholder } from "@web/features/assets/AssetImagePlaceholder";
import { ResearcherMyLoans } from "@web/features/loans/ResearcherMyLoans";
import { AssetDetailModal, type AssetDetail } from "@web/features/assets/AssetDetailModal";
import { assetStatusLabel } from "@web/features/assets/assetBadges";
import { ASSET_SEARCH_PLACEHOLDER, matchesAssetSearch } from "@web/features/assets/assetSearch";
import { useSession } from "@web/state/session";
import { useServerData, holderLabel } from "@web/state/serverData";
import * as assetsApi from "@web/api/assets.api";
import * as inspectionsApi from "@web/api/inspections.api";
import * as maintenanceApi from "@web/api/maintenance.api";
import { otherIssueTypeId, useFormLookups } from "@web/features/lookups/useLookups";
import { Alert, AlertDescription, AlertTitle } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent } from "@web/components/ui/card";
import { Label } from "@web/components/ui/label";
import { Skeleton } from "@web/components/ui/skeleton";
import { Textarea } from "@web/components/ui/textarea";
import { Switch } from "@web/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@web/components/ui/select";
import { cn } from "@web/components/ui/utils";
import { compressImage, ASSET_PHOTO_MAX_SIDE, PHOTO_UNREADABLE_MESSAGE } from "@web/features/images/compressImage";
import { SUGGESTED_HEALTH_SCORE, type AssetCondition } from "@shared/enums/assetCondition";

/** Longest side, in pixels, an uploaded QR picture is shrunk to before it is read. */
const QR_UPLOAD_MAX_SIDE = 1000;
const QR_NOT_AN_IMAGE_MESSAGE = "That file can't be read as a picture. Upload a PNG or JPG of the QR tag.";
const CAMERA_NEEDS_HTTPS_MESSAGE =
  "This browser only opens the camera on a secure (https) address. Use Upload QR Image, or search by tag in Available Assets.";
const CAMERA_UNAVAILABLE_MESSAGE =
  "The camera could not be opened (no camera, or access was not allowed). Use Upload QR Image, or search by tag in Available Assets.";

// Keys are the Prisma enum member names of `asset_inspections.condition` (underscore
// form), not the space-separated strings stored in the database; see the @map values
// in schema.prisma.
const CONDITION_TEXT_CLASS: Record<string, string> = {
  PERFECT: "text-success-subtle-foreground",
  OPERATIONAL: "text-info-subtle-foreground",
  MINOR_DRIFT: "text-warning-subtle-foreground",
  DEGRADED: "text-warning-subtle-foreground",
  CRITICAL_DEFECT: "text-destructive-subtle-foreground",
};

const statusPresets = [
  { label: "Perfect", severity: "healthy", activeClass: "border-success bg-success-subtle text-success-subtle-foreground" },
  { label: "Operational", severity: "healthy", activeClass: "border-info bg-info-subtle text-info-subtle-foreground" },
  { label: "Minor Drift", severity: "warn", activeClass: "border-warning bg-warning-subtle text-warning-subtle-foreground" },
  { label: "Degraded Performance", severity: "alert", activeClass: "border-warning bg-warning-subtle text-warning-subtle-foreground" },
  { label: "Critical Failure", severity: "critical", activeClass: "border-destructive bg-destructive-subtle text-destructive-subtle-foreground" },
];

/**
 * Shows one Custodian tab. Loads the asset list itself through assetsApi.listAssets() when it
 * opens and on every tab change, and uses the shared list until that answer arrives.
 * - myassets / myloans: the borrower's loans and active custody list.
 * - available: available assets, filtered by category, campus, lab, and search, with the detail modal for a loan request.
 * - scan: reads a QR tag from the camera or an uploaded picture and opens that asset.
 * - report: a Self Report on an asset the person holds, optionally filing a repair ticket too.
 *
 * @param activeTab "myassets", "myloans", "available", "scan", or "report"
 */
export function CustodianPortal({ activeTab }: { activeTab: string }) {
  const { currentUser } = useSession();
  const { assets, syncFromDb } = useServerData();
  const { lookups } = useFormLookups();

  const [selectedAsset, setSelectedAsset] = useState<AssetDetail | null>(null);
  const [scanActive, setScanActive] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  // Why the camera or the uploaded picture could not be read, shown under the buttons.
  const [scanError, setScanError] = useState<string | null>(null);

  const [reportAsset, setReportAsset] = useState("");
  const [reportStatus, setReportStatus] = useState("Perfect");
  const [reportDesc, setReportDesc] = useState("");
  const [reportImages, setReportImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<null | "healthy" | "repair">(null);
  const [reportError, setReportError] = useState<string | null>(null);
  // The server's sentence when the report was saved but the repair ticket after it was refused.
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [requestImmediate, setRequestImmediate] = useState(false);
  const [submittedRef, setSubmittedRef] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter states for Available Assets
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [filterLoc, setFilterLoc] = useState("All");
  const [filterLab, setFilterLab] = useState("All");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Live equipment data pulled from the MySQL-backed API, same approach as the Staff pages
  const [dbAssets, setDbAssets] = useState<any[]>([]);
  const [loadingDbAssets, setLoadingDbAssets] = useState(false);
  const [dbAssetsError, setDbAssetsError] = useState<string | null>(null);

  const fetchDbAssets = async () => {
    setLoadingDbAssets(true);
    setDbAssetsError(null);
    try {
      const data = await assetsApi.listAssets();
      if (data.success) {
        setDbAssets(data.assets);
      } else {
        throw new Error(data.error || "Failed to fetch assets from server");
      }
    } catch (err: any) {
      console.error("Failed to fetch database assets:", err);
      setDbAssetsError(err.message || "Could not load assets from DB.");
    } finally {
      setLoadingDbAssets(false);
    }
  };

  // Loaded once each time a tab opens (every tab change mounts this screen again), so a loan
  // decided elsewhere shows up without a full page reload. (issue #92)
  useEffect(() => {
    fetchDbAssets();
  }, [activeTab]);

  const displayedAssets = dbAssets.length > 0 ? dbAssets : assets;
  // Matched by user id, never by name (issue #32). A disposal keeps the last custodian on the DISPOSED record, so the
  // id match alone would keep listing assets that are no longer in service.
  const custodianAssets = displayedAssets.filter(a => !!currentUser && a.custodianId === currentUser.userId && a.status !== "RETIRED");
  // A Self Report is offered only for assets the person holds (custodianId is their own id) and that are On Loan: the
  // server refuses anything else with 403 or 409. An asset in Maintenance is inspected through the repair steps. (issue #88)
  const reportEligibleAssets = custodianAssets.filter(a => a.status === "ON_LOAN");

  useEffect(() => {
    if (activeTab === "report") {
      const eligibleIds = new Set(reportEligibleAssets.map(a => a.id || a.asset_tag));
      if (!reportAsset || !eligibleIds.has(reportAsset)) {
        setReportAsset(reportEligibleAssets[0]?.id || reportEligibleAssets[0]?.asset_tag || "");
      }
    }
  }, [activeTab, reportEligibleAssets, reportAsset]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);

  const [scannedAssetData, setScannedAssetData] = useState<AssetDetail | null>(null);

  const handleScanSuccess = async (scannedText: string) => {
    let rawTag = scannedText.trim();
    if (rawTag.includes("/")) {
      const parts = rawTag.split("/");
      rawTag = parts[parts.length - 1];
    }
    const cleanTag = rawTag.toLowerCase();

    // 1. Search across database assets (displayedAssets) and context fallback assets
    let matched = displayedAssets.find((a: any) => {
      const id = String(a.id || a.asset_tag || "").toLowerCase();
      const serial = String(a.serial || a.serial_number || "").toLowerCase();
      const name = String(a.name || "").toLowerCase();
      return id === cleanTag || serial === cleanTag || (cleanTag.length >= 3 && name.includes(cleanTag));
    }) || assets.find((a: any) => {
      const id = String(a.id || "").toLowerCase();
      const serial = String(a.serial || "").toLowerCase();
      const name = String(a.name || "").toLowerCase();
      return id === cleanTag || serial === cleanTag || (cleanTag.length >= 3 && name.includes(cleanTag));
    });

    // 2. If not found in memory, re-fetch live database assets directly from server
    if (!matched) {
      try {
        const data = await assetsApi.listAssets();
        if (data.success && Array.isArray(data.assets)) {
          setDbAssets(data.assets);
          matched = data.assets.find((a: any) => {
            const id = String(a.id || a.asset_tag || "").toLowerCase();
            const serial = String(a.serial || a.serial_number || "").toLowerCase();
            const name = String(a.name || "").toLowerCase();
            return id === cleanTag || serial === cleanTag || (cleanTag.length >= 3 && name.includes(cleanTag));
          });
        }
      } catch (e) {
        console.error("Failed to query DB assets on QR scan:", e);
      }
    }

    if (matched) {
      const formattedAsset: AssetDetail = {
        id: matched.id || matched.asset_tag || rawTag,
        name: matched.name || matched.assetName || "Database Asset",
        serial: matched.serial || matched.serial_number || "-",
        manufacturer: matched.manufacturer || "-",
        category: matched.category || "DEV_KIT",
        funding: matched.funding || "DOST",
        project: matched.project,
        acquisitionValue: matched.acquisitionValue,
        presentValue: matched.presentValue,
        usefulLifeYears: matched.usefulLifeYears,
        procured: matched.procured || "",
        warranty: matched.warranty || "",
        location: matched.location || "Manila",
        lab: matched.lab || "CITe4D",
        status: matched.status,
        condition: matched.condition,
        assetCondition: matched.assetCondition,
        currentLocation: matched.currentLocation,
        custodian: matched.custodian,
        custodianHidden: matched.custodianHidden,
        description: matched.description,
        image: matched.image
      };
      setSelectedAsset(formattedAsset);
      setScannedAssetData(formattedAsset);
      setScanResult(formattedAsset.id);
      setScanError(null);
    } else {
      setScanError(`Asset tag "${rawTag}" was decoded but not found in the DLSU AdRIC database. Verify the tag or search in Available Assets.`);
    }
    setScanActive(false);
  };

  const handleQRUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared so picking the same file again still fires onChange.
    e.target.value = "";
    if (!file) return;
    setScanError(null);
    if (!file.type.startsWith("image/")) {
      setScanError(QR_NOT_AN_IMAGE_MESSAGE);
      return;
    }
    setScanLoading(true);
    const fail = (message: string) => {
      setScanLoading(false);
      setScanError(message);
    };
    const reader = new FileReader();
    reader.onerror = () => fail(QR_NOT_AN_IMAGE_MESSAGE);
    reader.onload = event => {
      const img = new Image();
      img.onerror = () => fail(QR_NOT_AN_IMAGE_MESSAGE);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          fail(QR_NOT_AN_IMAGE_MESSAGE);
          return;
        }
        // A phone photo is about 12 million pixels, and reading it at full size freezes the page. A QR tag
        // stays readable at this size.
        const scale = Math.min(1, QR_UPLOAD_MAX_SIDE / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        setScanLoading(false);
        if (code) {
          handleScanSuccess(code.data);
        } else {
          setScanError("No QR code was found in the picture. Upload a clear picture of the tag, or search by tag in Available Assets.");
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const tick = () => {
    if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          if (code) {
            handleScanSuccess(code.data);
            return;
          }
        }
      }
    }
    requestRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    if (scanActive && !scanLoading && !scanResult) {
      // Browsers give the camera only to https pages and localhost; on a plain http address mediaDevices is missing.
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanActive(false);
        setScanError(window.isSecureContext ? CAMERA_UNAVAILABLE_MESSAGE : CAMERA_NEEDS_HTTPS_MESSAGE);
        return;
      }
      setScanError(null);
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
        .then(s => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.setAttribute("playsinline", "true");
            videoRef.current.play();
            requestRef.current = requestAnimationFrame(tick);
          }
        })
        .catch(err => {
          console.error("Camera access error:", err);
          setScanActive(false);
          setScanError(CAMERA_UNAVAILABLE_MESSAGE);
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [scanActive, scanLoading, scanResult]);



  const selectedPreset = statusPresets.find(p => p.label === reportStatus);
  const isAlert = selectedPreset && (selectedPreset.severity === "alert" || selectedPreset.severity === "critical");
  const isWarn = selectedPreset?.severity === "warn";
  const isHealthy = selectedPreset && (selectedPreset.severity === "healthy");
  const descHasFault = /fail|broken|damage|crack|overheat|error|malfunction|defect|fault|not work/i.test(reportDesc);
  const triggerRepair = isAlert || (isWarn && descHasFault) || requestImmediate;

  const containerBorderClass =
    submitResult === "healthy" ? "border-success/50"
      : submitResult === "repair" || triggerRepair ? "border-destructive/50"
        : isWarn ? "border-warning/50"
          : isHealthy ? "border-success/40"
            : "border-border";

  const handleImageFiles = async (files: FileList | null) => {
    if (!files) return;
    setReportError(null);
    const picked = Array.from(files).slice(0, 5 - reportImages.length);
    const results = await Promise.allSettled(picked.map(f => compressImage(f, ASSET_PHOTO_MAX_SIDE)));
    const photos = results.flatMap(r => (r.status === "fulfilled" ? [r.value] : []));
    if (photos.length > 0) setReportImages(p => [...p, ...photos].slice(0, 5));
    if (photos.length < results.length) setReportError(PHOTO_UNREADABLE_MESSAGE);
  };

  const handleSubmitReport = async () => {
    const eligibleAsset = reportEligibleAssets.find(a => a.id === reportAsset || a.asset_tag === reportAsset) || reportEligibleAssets[0];
    const selectedAssetId = eligibleAsset?.id || eligibleAsset?.asset_tag;
    if (!selectedAssetId) {
      setReportError("Please select an asset to inspect.");
      return;
    }
    setSubmitting(true);

    const ref = `RPT-2026-${String(Math.floor(Math.random() * 900 + 100))}`;
    setSubmittedRef(ref);
    const assetObj = eligibleAsset;
    const targetTag = assetObj?.id || assetObj?.asset_tag || selectedAssetId;

    const conditionEnumMap: Record<string, AssetCondition> = {
      "Perfect": "PERFECT",
      "Operational": "OPERATIONAL",
      "Minor Drift": "MINOR_DRIFT",
      "Degraded Performance": "DEGRADED",
      "Critical Failure": "CRITICAL_DEFECT",
    };
    const reportConditionEnum = conditionEnumMap[reportStatus] || "PERFECT";
    const fullRemarks = reportDesc || `Periodic custodian inspection check submitted. Status: ${reportStatus}`;
    const firstImg = reportImages.length > 0 ? reportImages[0] : null;

    setReportError(null);
    setTicketError(null);

    try {
      // 1. File the Self Report. The inspection's remarks hold at most 255 characters; a repair ticket below gets the whole text.
      const res = await inspectionsApi.submitInspectionRaw(targetTag, {
        condition: reportConditionEnum,
        healthScore: SUGGESTED_HEALTH_SCORE[reportConditionEnum],
        remarks: fullRemarks.slice(0, 255),
        photo: firstImg,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        // The form stays open, so the custodian sees why and can fix it or cancel. (H-16)
        setReportError(body?.error || "The inspection report could not be saved. Please try again.");
        return;
      }

      syncFromDb();

      // 2. Trigger repair request to Staff if critical fault or immediate inspection requested
      if (triggerRepair) {
        // The ticket carries the "Other" issue type and the report text; TSG picks the real work when it receives the asset.
        const issueTypeId = otherIssueTypeId(lookups);
        const ticket = issueTypeId === null
          ? { success: false, error: "The issue types could not be loaded." }
          : await maintenanceApi.reportIssue(targetTag, { issueTypeId, issueDescription: fullRemarks });
        if (ticket.success) {
          setSubmittedRef(`MNT-${ticket.maintenance.maintenanceId}`);
          setSubmitResult("repair");
          syncFromDb();
        } else {
          setTicketError(ticket.error || "The repair ticket could not be filed.");
          setSubmitResult("healthy");
        }
      } else {
        setSubmitResult("healthy");
      }

      await fetchDbAssets();
    } catch (err: any) {
      console.error("Failed to save custodian inspection report in MySQL asset_inspections:", err);
      setReportError(err?.message || "The inspection report could not be saved: the server could not be reached. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetReport = () => { setReportAsset(""); setReportStatus(""); setReportDesc(""); setReportImages([]); setSubmitResult(null); setSubmittedRef(""); setRequestImmediate(false); setReportError(null); setTicketError(null); };

  // My Assets / My Loans
  if (activeTab === "myassets" || activeTab === "myloans") {
    return <ResearcherMyLoans />;
  }

  // Available Assets
  if (activeTab === "available") {
    const availableAssets = displayedAssets.filter(a =>
      a.status === "AVAILABLE" &&
      (filterCategory === "All" || a.category === filterCategory) &&
      (filterLoc === "All" || a.location === filterLoc) &&
      (filterLab === "All" || a.lab === filterLab) &&
      matchesAssetSearch(a, search)
    );

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-foreground">Available Assets</h1>
            <p className="text-muted-foreground text-sm">Assets you can request to borrow, from every lab.</p>
          </div>
          <div className="flex rounded-lg overflow-hidden border border-border">
            <Button variant={viewMode === "list" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("list")} className="rounded-none">
              <List className="size-4" aria-hidden="true" />
              List
            </Button>
            <Button variant={viewMode === "grid" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("grid")} className="rounded-none">
              <LayoutGrid className="size-4" aria-hidden="true" />
              Grid
            </Button>
          </div>
        </div>

        {!loadingDbAssets && dbAssetsError && (
          <Alert variant="warning">
            <AlertTriangle className="size-4" aria-hidden="true" />
            <AlertDescription>{dbAssetsError} Showing the last list loaded.</AlertDescription>
          </Alert>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative col-span-1">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" aria-hidden="true" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={ASSET_SEARCH_PLACEHOLDER}
              aria-label="Search available assets"
              className="pl-9"
            />
          </div>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger aria-label="Filter by category"><SelectValue placeholder="All Categories" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Categories</SelectItem>
              {(lookups?.categories ?? []).map(c => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterLoc} onValueChange={setFilterLoc}>
            <SelectTrigger aria-label="Filter by campus"><SelectValue placeholder="All Campuses" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Campuses</SelectItem>
              <SelectItem value="Manila">Manila</SelectItem>
              <SelectItem value="Laguna">Laguna</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterLab} onValueChange={setFilterLab}>
            <SelectTrigger aria-label="Filter by lab"><SelectValue placeholder="All Labs" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Labs</SelectItem>
              {["CITe4D", "CAR", "CeLT", "CeHCI", "Bio", "HXIL", "GAME", "CIVI", "CNIS", "TE3D"].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {loadingDbAssets && displayedAssets.length === 0 ? (
          viewMode === "grid" ? (
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map(n => (
                <Card key={n} className="overflow-hidden p-0 gap-0 min-w-0">
                  <Skeleton className="w-full aspect-[4/3] rounded-none" />
                  <div className="p-4 flex flex-col gap-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {[1, 2, 3, 4].map(n => (
                <Card key={n} className="overflow-hidden p-0 gap-0">
                  <div className="flex items-center gap-4 p-4">
                    <Skeleton className="w-28 h-20 rounded-md shrink-0" />
                    <div className="flex-1 flex flex-col gap-2">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-56" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )
        ) : availableAssets.length === 0 ? (
          <Card className="text-center p-8 text-sm text-muted-foreground">No available assets match the active filters.</Card>
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {availableAssets.map(asset => (
              <button
                key={asset.id}
                type="button"
                onClick={() => setSelectedAsset(asset)}
                className="text-left min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              >
                <Card className="overflow-hidden p-0 gap-0 h-full flex flex-col transition-colors duration-150 hover:border-primary/40">
                  <div className="w-full aspect-[4/3] overflow-hidden shrink-0 bg-muted/20">
                    <AssetImagePlaceholder category={asset.category} aspectRatio="4/3" imageUrl={asset.image || (asset as any).image_url} />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="tag">{asset.id}</Badge>
                        <Badge variant="success">{assetStatusLabel(asset.status)}</Badge>
                      </div>
                      <p className="text-sm font-semibold text-foreground line-clamp-1 mt-1">{asset.name}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums truncate">{asset.serial}</span>
                        <span>{asset.lab}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-2 text-xs border-t border-border pt-2">
                      <span className="text-muted-foreground truncate">{asset.currentLocation || asset.location}</span>
                      <span className={cn("font-medium shrink-0", CONDITION_TEXT_CLASS[asset.assetCondition] ?? "text-success-subtle-foreground")}>
                        {(asset.assetCondition || "PERFECT").replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                </Card>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {availableAssets.map(asset => (
              <button
                key={asset.id}
                type="button"
                onClick={() => setSelectedAsset(asset)}
                className="text-left w-full rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              >
                <Card className="overflow-hidden p-0 gap-0 transition-colors duration-150 hover:border-primary/40">
                  <div className="flex flex-col sm:flex-row">
                    <div className="w-full sm:w-28 shrink-0">
                      <AssetImagePlaceholder category={asset.category} aspectRatio="4/3" imageUrl={asset.image || (asset as any).image_url} />
                    </div>
                    <div className="flex-1 px-4 py-3 flex flex-col gap-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="tag">{asset.id}</Badge>
                        <Badge variant="success">{assetStatusLabel(asset.status)}</Badge>
                      </div>
                      <p className="text-sm font-semibold text-foreground">{asset.name}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums">{asset.serial}</span>
                        <span className="flex items-center gap-1">
                          <Package className="size-3" aria-hidden="true" />
                          <span>{asset.lab}</span>
                          <span>({asset.currentLocation || asset.location})</span>
                        </span>
                        <span className={cn("font-medium", CONDITION_TEXT_CLASS[asset.assetCondition] ?? "text-success-subtle-foreground")}>
                          {(asset.assetCondition || "PERFECT").replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              </button>
            ))}
          </div>
        )}

        <AssetDetailModal asset={selectedAsset} onClose={() => setSelectedAsset(null)} />
      </div>
    );
  }

  // QR Scan
  // TODO(M-15): camera or uploaded picture only; there is no manual tag entry (panel D1). A QR feature would add it.
  if (activeTab === "scan") {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-foreground">QR Scan</h1>
          <p className="text-muted-foreground text-sm">Scan any lab asset's QR tag to retrieve its information.</p>
        </div>
        <div className="flex flex-col items-center gap-4">
          <div className={cn("w-full max-w-sm aspect-square rounded-xl flex flex-col items-center justify-center relative overflow-hidden border-2 transition-colors duration-150", scanActive ? "bg-sidebar border-primary" : "bg-muted border-border")}>
            {!scanActive && !scanResult && (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Camera className="size-10" aria-hidden="true" />
                <p className="text-sm">Camera is off</p>
              </div>
            )}
            {scanActive && !scanLoading && !scanResult && (
              <div className="absolute inset-0 bg-sidebar">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />
                {[{ top: 16, left: 16 }, { top: 16, right: 16 }, { bottom: 16, left: 16 }, { bottom: 16, right: 16 }].map((s, i) => (
                  <div key={i} className="absolute size-8 border-[3px] border-sidebar-primary" style={{ ...s, borderTopWidth: s.top !== undefined ? 3 : 0, borderBottomWidth: s.bottom !== undefined ? 3 : 0, borderLeftWidth: s.left !== undefined ? 3 : 0, borderRightWidth: s.right !== undefined ? 3 : 0 }} />
                ))}
                <div className="qr-scanline absolute left-[10%] right-[10%] top-1/2 h-0.5 bg-sidebar-primary opacity-80" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-sidebar-primary text-xs font-medium text-center bg-sidebar/80 px-4 py-2 rounded-lg flex flex-col gap-1">
                    <span>Scanning...</span>
                    <span className="text-sidebar-foreground/80">Align QR code within frame</span>
                  </div>
                </div>
              </div>
            )}
            {scanLoading && (
              <div className="flex flex-col items-center gap-2">
                <Loader className="size-6 text-primary animate-spin" aria-hidden="true" />
                <p className="text-sm text-primary">Reading QR code...</p>
              </div>
            )}
            {scanResult && (
              <div className="flex flex-col items-center gap-3 p-6 text-center w-full">
                <div className="size-12 rounded-xl bg-success-subtle flex items-center justify-center">
                  <CheckCircle className="size-6 text-success" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-foreground">Asset found</p>
                <div className="bg-success-subtle border border-success/25 rounded-lg p-3 w-full text-left flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="tag">{scannedAssetData?.id || scanResult}</Badge>
                    <span className="text-xs font-semibold text-foreground">{scannedAssetData?.name || "Asset"}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-success-subtle-foreground">
                    <span>
                      Availability: <span className="font-semibold">{scannedAssetData?.status ? assetStatusLabel(scannedAssetData.status) : "Unknown"}</span>
                    </span>
                    <span>Lab: {scannedAssetData?.lab || "CITe4D"}</span>
                    <span>{scannedAssetData?.location || "Manila"}</span>
                  </div>
                  {scannedAssetData && (
                    <p className="text-xs text-muted-foreground font-mono">
                      Custodian: {holderLabel(scannedAssetData.custodian, scannedAssetData.custodianHidden)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 w-full max-w-sm">
            {!scanActive && !scanResult && (
              <div className="flex flex-col gap-2 w-full">
                <Button className="w-full" size="lg" onClick={() => setScanActive(true)}>
                  <Camera className="size-4" aria-hidden="true" />
                  Start Camera
                </Button>
                <Button variant="outline" size="lg" className="w-full" asChild>
                  <label htmlFor="qr-upload-input" className="cursor-pointer">
                    <Upload className="size-4" aria-hidden="true" />
                    Upload QR Image
                  </label>
                </Button>
                <input
                  id="qr-upload-input"
                  type="file"
                  accept="image/*"
                  onChange={handleQRUpload}
                  className="hidden"
                />
              </div>
            )}
            {scanActive && !scanLoading && !scanResult && (
              <Button variant="outline" className="w-full" onClick={() => setScanActive(false)}>
                <X className="size-4" aria-hidden="true" />
                Cancel
              </Button>
            )}
            {scanResult && (
              <Button variant="outline" className="w-full" onClick={() => { setScanResult(null); setScanActive(false); setScanError(null); }}>
                Scan Another
              </Button>
            )}
            {scanError && !scanActive && !scanResult && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertDescription>{scanError}</AlertDescription>
              </Alert>
            )}
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />
        <style>{`@keyframes qrScanline{from{transform:translateY(-96px)}to{transform:translateY(96px)}} .qr-scanline{animation:qrScanline 1.6s ease-in-out infinite alternate} @media (prefers-reduced-motion: reduce){.qr-scanline{animation:none;transform:none}}`}</style>
        <AssetDetailModal asset={selectedAsset} onClose={() => setSelectedAsset(null)} />
      </div>
    );
  }

  // Send Inspection Report
  return (
    <div className="max-w-xl mx-auto flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-foreground">Send Inspection Report</h1>
        <p className="text-muted-foreground text-sm">Report the condition of an asset you hold. Staff see it in the inspection log.</p>
      </div>

      {/* Submit result */}
      {submitResult && (
        <Card className={cn("border text-center", submitResult === "healthy" ? "border-success/40 bg-success-subtle/40" : "border-destructive/40 bg-destructive-subtle/40")}>
          <CardContent className="pt-6 pb-6 flex flex-col items-center gap-3">
            <div className={cn("size-14 rounded-xl flex items-center justify-center", submitResult === "healthy" ? "bg-success-subtle text-success" : "bg-destructive-subtle text-destructive")}>
              {submitResult === "healthy" ? <CheckCircle className="size-7" aria-hidden="true" /> : <Zap className="size-7" aria-hidden="true" />}
            </div>
            <p className={cn("text-base font-semibold", submitResult === "healthy" ? "text-success-subtle-foreground" : "text-destructive-subtle-foreground")}>
              {submitResult === "healthy" ? "Report Sent" : "Repair Requested"}
            </p>
            <p className={cn("text-sm", submitResult === "healthy" ? "text-success-subtle-foreground" : "text-destructive-subtle-foreground")}>
              {submitResult === "healthy" ? "Your report is saved." : <>Your report went to TSG as a repair ticket. Ref: <span className="font-semibold font-mono tabular-nums">{submittedRef}</span></>}
            </p>
            {submitResult === "healthy" && ticketError && (
              <Alert variant="warning" className="text-left">
                <AlertTriangle className="size-4" aria-hidden="true" />
                <AlertDescription>The repair ticket was not filed: {ticketError}</AlertDescription>
              </Alert>
            )}
            {submitResult === "repair" && (
              <Alert variant="destructive" className="text-left">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertTitle>Staff notified</AlertTitle>
                <AlertDescription className="flex flex-col gap-1">
                  <span>Status: <span className="font-semibold">{reportStatus}</span></span>
                  {reportDesc && <span>"{reportDesc.slice(0, 80)}{reportDesc.length > 80 ? "..." : ""}"</span>}
                </AlertDescription>
              </Alert>
            )}
            <Button onClick={resetReport} variant={submitResult === "repair" ? "destructive" : "default"}>
              Submit Another Report
            </Button>
          </CardContent>
        </Card>
      )}

      {!submitResult && reportEligibleAssets.length === 0 && (
        <Card className="text-center p-8 text-sm text-muted-foreground">No assets to report.</Card>
      )}

      {!submitResult && reportEligibleAssets.length > 0 && (
        <div className="flex flex-col gap-4">
          {/* Asset selector */}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-foreground">Select asset under inspection</p>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Select asset under inspection">
              {reportEligibleAssets.map(asset => {
                const isSelected = reportAsset === asset.id;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => { setReportAsset(asset.id); setReportError(null); }}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border text-left transition-colors duration-150 w-full focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
                      isSelected ? "border-primary bg-secondary/70" : "border-border bg-card hover:border-input-hover",
                    )}
                  >
                    <div className="w-12 h-9 rounded overflow-hidden shrink-0">
                      <AssetImagePlaceholder category={asset.category} aspectRatio="4/3" imageUrl={asset.image || (asset as any).image_url} />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <p className="text-sm font-semibold text-foreground truncate">{asset.name}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="tag">{asset.id}</Badge>
                        <span>{asset.lab}</span>
                      </div>
                    </div>
                    {isSelected && <CheckCircle className="size-4 text-primary shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Report form container: border changes based on state */}
          <Card className={cn("p-5 flex flex-col gap-5 transition-colors duration-150", containerBorderClass)}>
            {/* State banner */}
            {selectedPreset && (
              <Alert variant={isAlert ? "destructive" : isWarn ? "warning" : "success"}>
                {isAlert ? (
                  <Zap className="size-4" aria-hidden="true" />
                ) : isWarn ? (
                  <AlertTriangle className="size-4" aria-hidden="true" />
                ) : (
                  <CheckCircle className="size-4" aria-hidden="true" />
                )}
                <AlertDescription>
                  {isAlert
                    ? "A repair request will go to Staff when you send this."
                    : isWarn && descHasFault
                      ? "Your description sounds like a fault, so Staff will be told when you send this."
                      : isWarn
                        ? "Describe the problem so Staff can tell whether it needs a repair."
                        : "No problem reported. The report will be saved."}
                </AlertDescription>
              </Alert>
            )}

            {/* Component 1: Image upload */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-photo-input">Asset photo upload</Label>
              <div
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); handleImageFiles(e.dataTransfer.files); }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-xl p-6 flex flex-col items-center gap-2 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
                  dragging ? "border-primary bg-secondary" : "border-primary/40 bg-secondary/30 hover:bg-secondary/60",
                )}
              >
                <div className="size-11 rounded-xl bg-secondary flex items-center justify-center">
                  <Upload className="size-5 text-primary" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-foreground text-center">Take or upload a current physical picture of the asset</p>
                <p className="text-xs text-muted-foreground text-center">To confirm status and check-in presence</p>
                <p className="text-xs text-muted-foreground">PNG or JPG, up to 5 photos</p>
              </div>
              <input id="report-photo-input" ref={fileInputRef} type="file" multiple accept="image/*" onChange={e => handleImageFiles(e.target.files)} className="hidden" />
              {reportImages.length > 0 && (
                <div className="flex gap-3 mt-2 flex-wrap">
                  {reportImages.map((img, i) => (
                    <div key={i} className="relative">
                      <img src={img} alt={`Uploaded asset photo ${i + 1}`} className="w-20 h-16 object-cover rounded-lg border border-border" />
                      <Button
                        type="button"
                        size="icon"
                        variant="destructive"
                        aria-label="Remove photo"
                        className="absolute -top-2 -right-2 size-8 rounded-lg"
                        onClick={() => setReportImages(p => p.filter((_, j) => j !== i))}
                      >
                        <X className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Component 2a: Operational status preset selection */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">Operational Status (Preset selection)</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Operational status">
                {statusPresets.map(preset => {
                  const active = reportStatus === preset.label;
                  return (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setReportStatus(preset.label)}
                      className={cn(
                        active ? `${preset.activeClass} font-semibold` : "text-muted-foreground",
                      )}
                    >
                      {active && <CheckCircle className="size-3" aria-hidden="true" />}
                      {preset.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Component 2b: Manual description */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-description">Description</Label>
              <Textarea
                id="report-description"
                value={reportDesc}
                onChange={e => setReportDesc(e.target.value)}
                placeholder="Describe what you see or hear, and any damage."
                rows={4}
                className={cn("resize-y", triggerRepair && reportDesc ? "border-destructive" : "")}
              />
              {triggerRepair && reportDesc && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  <span>This sounds like a fault, so a repair request will go to Staff.</span>
                </p>
              )}
            </div>

            {/* Component 3: Request Immediate Technical Inspection Toggle */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-border bg-muted/40">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="immediate-inspection" className="cursor-pointer">
                    Request immediate technical inspection
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    For a serious fault: ask Staff to inspect it now.
                  </p>
                </div>
                <Switch
                  id="immediate-inspection"
                  checked={requestImmediate}
                  onCheckedChange={setRequestImmediate}
                  className="data-[state=checked]:bg-destructive"
                />
              </div>
              {requestImmediate && (
                <Alert variant="destructive">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  <AlertDescription>
                    This will bypass the regular trimestral cycle and file a repair ticket for TSG.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            {reportError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden="true" />
                <AlertDescription>{reportError}</AlertDescription>
              </Alert>
            )}

            <Button
              onClick={handleSubmitReport}
              disabled={submitting}
              variant={triggerRepair ? "destructive" : "default"}
              className="w-full h-11"
              size="lg"
            >
              {submitting ? (
                <>
                  <Loader className="size-4 animate-spin" aria-hidden="true" />
                  Sending Inspection Report...
                </>
              ) : triggerRepair ? (
                <>
                  <Zap className="size-4" aria-hidden="true" />
                  Send Inspection Report &amp; File Repair Ticket
                </>
              ) : (
                <>
                  <Send className="size-4" aria-hidden="true" />
                  Send Inspection Report
                </>
              )}
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}