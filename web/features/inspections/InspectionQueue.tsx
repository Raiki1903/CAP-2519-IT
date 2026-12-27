/**
 * Inspection queue: the Available assets due for a routine inspection, from the server, grouped by lab group (A to D,
 * and Other for a lab in none), with a period picker and a button to inspect each asset and file a Routine inspection.
 * Layer: feature component. Called by pages/staff/InspectionsPage.tsx.
 * Calls: api/inspections.api.ts getRoutineQueue() and submitInspectionRaw(), features/inspections/InspectionFields.tsx,
 * state/serverData.tsx syncFromDb().
 * Used by: Staff single-item inspection.
 */
import { useCallback, useEffect, useState } from "react";
import { useServerData } from "@web/state/serverData";
import * as inspectionsApi from "@web/api/inspections.api";
import { AssetTagBadge } from "@web/features/assets/assetBadges";
import { EMPTY_INSPECTION, InspectionFields, toInspectionInput, type InspectionFieldsValue } from "@web/features/inspections/InspectionFields";
import { compressImage, ASSET_PHOTO_MAX_SIDE, PHOTO_UNREADABLE_MESSAGE } from "@web/features/images/compressImage";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@web/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@web/components/ui/select";
import { Button } from "@web/components/ui/button";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@web/components/ui/card";
import { Label } from "@web/components/ui/label";
import { Skeleton } from "@web/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@web/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@web/components/ui/table";
import { DEFAULT_ROUTINE_PERIOD_DAYS, OTHER_INSPECTION_GROUP_ID, ROUTINE_PERIOD_OPTIONS } from "@shared/constants/inspectionGroups";
import type { RoutineQueueEntry, RoutineQueueGroup } from "@shared/types/inspections";
import { CheckCircle2, ClipboardCheck, Camera, Upload } from "lucide-react";

/** A date-time as "Oct 9, 2026". */
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/**
 * Shows the period picker, one tab per lab group with the assets the server says are due, and the dialog that files one
 * asset's Routine inspection. Submitting posts the inspection through inspectionsApi.submitInspectionRaw(), then reloads
 * the queue (the asset leaves it, because TSG just inspected it) and calls onReportSaved.
 *
 * @param onReportSaved reloads the page's inspection log after a successful post
 */
export function InspectionQueue({ onReportSaved }: { onReportSaved: () => Promise<void> }) {
  const { syncFromDb } = useServerData();
  const [days, setDays] = useState<number>(DEFAULT_ROUTINE_PERIOD_DAYS);
  const [groups, setGroups] = useState<RoutineQueueGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState("A");
  const [selected, setSelected] = useState<RoutineQueueEntry | null>(null);
  const [inspection, setInspection] = useState<InspectionFieldsValue>(EMPTY_INSPECTION);
  const [photo, setPhoto] = useState<string>("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const loadQueue = useCallback(async () => {
    try {
      const data = await inspectionsApi.getRoutineQueue(days);
      if (data.success && Array.isArray(data.groups)) {
        setGroups(data.groups);
        setLoadError(null);
      } else {
        setLoadError(data.error || "The inspection queue could not be loaded.");
      }
    } catch (e) {
      console.error("Failed to load the routine queue:", e);
      setLoadError("The inspection queue could not be loaded: the server could not be reached.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    setLoading(true);
    loadQueue();
  }, [loadQueue]);

  // A lab in none of the four groups gets its own "Other" tab, only when it has assets due, so they are not hidden.
  const shownGroups = groups.filter(g => g.group !== OTHER_INSPECTION_GROUP_ID || g.assets.length > 0);

  const openDialog = (entry: RoutineQueueEntry) => {
    setSelected(entry);
    setInspection(EMPTY_INSPECTION);
    setPhoto("");
    setSubmitError(null);
  };

  const submit = async () => {
    if (!selected || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      let res: Response;
      try {
        res = await inspectionsApi.submitInspectionRaw(selected.asset.tag, { ...toInspectionInput(inspection), photo: photo || null });
      } catch (e) {
        console.error("Failed to file the routine inspection:", e);
        setSubmitError("The inspection could not be saved: the server could not be reached. Please try again.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        // The dialog stays open, so the inspector sees why and can cancel.
        setSubmitError(body?.error || "The inspection could not be saved. Please try again.");
        return;
      }
      const name = selected.asset.name;
      setSelected(null);
      await loadQueue();
      await onReportSaved();
      syncFromDb();
      setStatusNotice(`Inspection saved for ${name}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 mb-8">
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="inspection-period-select" className="text-xs font-medium text-foreground">
          Not inspected in the last
        </Label>
        <Select value={String(days)} onValueChange={v => setDays(Number(v))}>
          <SelectTrigger id="inspection-period-select" className="h-9 w-36 text-sm" aria-label="Inspection period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROUTINE_PERIOD_OPTIONS.map(d => (
              <SelectItem key={d} value={String(d)}>{d} days</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Only Available assets are listed. Assets that are out, in repair, missing, or retired are omitted.
        </p>
      </div>

      {statusNotice && (
        <Alert variant="success">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{statusNotice}</span>
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs text-current"
              onClick={() => setStatusNotice(null)}
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {loadError && (
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      {loading && groups.length === 0 ? (
        <Card className="p-5">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-64" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
            <Skeleton className="h-44 w-full" />
          </div>
        </Card>
      ) : (
        <Tabs value={activeGroup} onValueChange={setActiveGroup} className="gap-4">
          <TabsList className="flex-wrap h-auto">
            {shownGroups.map(g => (
              <TabsTrigger key={g.group} value={g.group} className="text-xs gap-2">
                <span>{g.name}</span>
                {g.assets.length > 0 && (
                  <Badge variant="destructive" className="tabular-nums">
                    {g.assets.length}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          {shownGroups.map(g => (
            <TabsContent key={g.group} value={g.group} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="pt-4 pb-4 flex flex-col gap-1">
                    <p className="text-xs font-medium text-muted-foreground">Due for inspection</p>
                    <p className="text-2xl font-semibold text-foreground metric-value tabular-nums">{g.assets.length}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4 pb-4 flex flex-col gap-1">
                    <p className="text-xs font-medium text-muted-foreground">Labs in group</p>
                    <p className="text-base font-semibold text-foreground">{g.labs.join(", ") || "None"}</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="overflow-hidden p-0">
                <CardHeader className="px-5 py-4 flex-row items-center justify-between border-b border-border">
                  <CardTitle className="text-sm font-semibold">
                    Inspection Queue: {g.name} ({g.labs.join(", ") || "no labs"})
                  </CardTitle>
                </CardHeader>
                {g.assets.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {["Asset", "Lab", "Last inspected by TSG", "Condition", "Action"].map(h => (
                          <TableHead key={h}>{h}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {g.assets.map(entry => (
                        <TableRow key={entry.asset.tag}>
                          <TableCell>
                            <div className="flex flex-col gap-1 items-start">
                              <p className="text-sm font-medium text-foreground">{entry.asset.name}</p>
                              <AssetTagBadge tag={entry.asset.tag} />
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{entry.asset.homeLab.code}</TableCell>
                          <TableCell className="text-xs text-muted-foreground tabular-nums">
                            {entry.lastTsgInspectionAt ? shortDate(entry.lastTsgInspectionAt) : "Never"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {entry.asset.conditionLabel ?? "Not inspected"}
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openDialog(entry)}
                            >
                              <ClipboardCheck className="size-4" aria-hidden="true" /> Inspect Asset
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-6 text-center text-sm text-muted-foreground bg-muted/20">
                    No Available asset in {g.name} is due for an inspection within {days} days.
                  </div>
                )}
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      )}

      {/* Log Routine Inspection Dialog for one queue item */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && !isSubmitting && setSelected(null)}>
        {selected && (
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardCheck className="size-5 text-primary shrink-0" aria-hidden="true" />
                <span>Log Routine Inspection</span>
              </DialogTitle>
              <DialogDescription>
                Record the condition found for {selected.asset.name} ({selected.asset.tag}). It becomes the asset's current condition.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-1">
              <InspectionFields value={inspection} onChange={setInspection} heading="Condition rating" />

              <div className="flex flex-col gap-2">
                <Label htmlFor="inspection-img-input" className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <Camera className="size-4 text-primary" aria-hidden="true" />
                  <span>Inspection photo proof (optional)</span>
                </Label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    id="inspection-img-input"
                    className="sr-only"
                    onChange={async (e) => {
                      const input = e.target;
                      const file = input.files?.[0];
                      if (!file) return;
                      setSubmitError(null);
                      try {
                        setPhoto(await compressImage(file, ASSET_PHOTO_MAX_SIDE));
                      } catch {
                        setSubmitError(PHOTO_UNREADABLE_MESSAGE);
                        input.value = "";
                      }
                    }}
                  />
                  <label
                    htmlFor="inspection-img-input"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground cursor-pointer hover:bg-muted transition-colors duration-150 focus-within:outline-2 focus-within:outline-ring"
                  >
                    <Upload className="size-4" aria-hidden="true" />
                    <span>{photo ? "Change Photo" : "Upload Photo"}</span>
                  </label>
                  {photo && (
                    <div className="flex items-center gap-2">
                      <img src={photo} alt="Inspection proof" className="size-10 object-cover rounded border border-border" />
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => setPhoto("")}
                        className="h-auto p-0 text-xs text-destructive"
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {submitError && (
                <Alert variant="destructive">
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" disabled={isSubmitting} onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button type="button" size="sm" disabled={isSubmitting} onClick={submit}>
                {isSubmitting ? "Saving..." : "Save Inspection"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
