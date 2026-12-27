/**
 * Intake wizard: the three-step form Staff use to register a newly acquired asset.
 * Layer: feature component. Called by pages/staff/RegisterPage.tsx.
 * Calls: api/assets.api.ts createAssetRaw() and readResult(), features/lookups/useLookups.ts (labs, categories, funding sources, and projects), state/serverData.tsx syncFromDb().
 * The registration sends the contract body (centerId, fundingSourceId, projectId, and the Initial inspection).
 * Used by: Staff asset registration.
 */
import { useEffect, useState } from "react";
import { useServerData } from "@web/state/serverData";
import * as assetsApi from "@web/api/assets.api";
import { ASSET_CONDITIONS, ASSET_CONDITION_LABELS, SUGGESTED_HEALTH_SCORE, type AssetCondition } from "@shared/enums/assetCondition";
import type { AssetCreateInput } from "@shared/types/assets";
import { Alert, AlertDescription } from "@web/components/ui/alert";
import { Button } from "@web/components/ui/button";
import { Input } from "@web/components/ui/input";
import { Textarea } from "@web/components/ui/textarea";
import { Badge } from "@web/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@web/components/ui/card";
import { Label } from "@web/components/ui/label";
import { Separator } from "@web/components/ui/separator";
import { useFormLookups } from "@web/features/lookups/useLookups";
import { compressImage, ASSET_PHOTO_MAX_SIDE, PHOTO_UNREADABLE_MESSAGE } from "@web/features/images/compressImage";

interface IntakeForm {
  name: string;
  serial: string;
  manufacturer: string;
  category: string;
  /** A funding source id as text, "" for none. */
  fundingSourceId: string;
  /** The owning project's id as text, "" for none. */
  projectId: string;
  acquisitionValue: number;
  procured: string;
  warranty: string;
  /** The home lab's id as text. */
  centerId: string;
  homeRoom: string;
  /** The condition of the Initial inspection. */
  condition: AssetCondition;
  image?: string;
  remarks?: string;
}

const SELECT_CLASS = "flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

const generateAdricSerial = () => {
  const year = new Date().getFullYear();
  const hex = Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, "0").toUpperCase();
  return `ADRIC-${year}-${hex}`;
};

const createEmptyForm = (centerId = ""): IntakeForm => ({
  name: "", serial: generateAdricSerial(), manufacturer: "", category: "CPU",
  fundingSourceId: "", projectId: "", acquisitionValue: 0, procured: new Date().toISOString().split("T")[0],
  warranty: "", centerId, homeRoom: "", condition: "PERFECT", image: "", remarks: ""
});

/** The registration body for the form: the master data and the Initial inspection with its suggested health score. */
function createBody(form: IntakeForm): AssetCreateInput {
  return {
    name: form.name,
    category: form.category,
    serialNumber: form.serial || null,
    manufacturer: form.manufacturer || null,
    centerId: Number(form.centerId),
    homeRoom: form.homeRoom || null,
    fundingSourceId: form.fundingSourceId ? Number(form.fundingSourceId) : null,
    projectId: form.projectId ? Number(form.projectId) : null,
    acquisitionValue: form.acquisitionValue || null,
    procurementDate: form.procured || null,
    warrantyExpiry: form.warranty || null,
    imageUrl: form.image || null,
    initialInspection: {
      condition: form.condition,
      healthScore: SUGGESTED_HEALTH_SCORE[form.condition],
      remarks: form.remarks || null,
    },
  };
}

/**
 * Collects the asset's details over three steps (identity and photo, procurement, funding, and owning project,
 * home lab, room, and the Initial inspection) and registers it through assetsApi.createAssetRaw(). On success it
 * reloads the shared lists and starts over at step 1; on failure it shows the server's error
 * text under the buttons. Takes no props.
 */
export function IntakeWizard() {
  const { syncFromDb } = useServerData();
  const [form, setForm] = useState<IntakeForm>(createEmptyForm);
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const { lookups, failed: lookupsFailed } = useFormLookups();
  const labs = lookups?.labs ?? [];
  const categories = lookups?.categories ?? [];
  // The home lab starts on the first lab in the list: there is no default lab.
  const startingLab = labs.length > 0 ? String(labs[0].centerId) : "";
  useEffect(() => {
    if (labs.length > 0 && !labs.some(l => String(l.centerId) === form.centerId)) setForm(f => ({ ...f, centerId: startingLab }));
    // The category starts on CPU while it is offered, otherwise on the first active category.
    if (categories.length > 0 && !categories.some(c => c.key === form.category)) setForm(f => ({ ...f, category: categories[0].key }));
  }, [lookups]);

  const handleSubmit = async () => {
    setSubmitted(true);
    setRegistrationError(null);
    try {
      const res = await assetsApi.createAssetRaw(createBody(form));
      const result = await assetsApi.readResult(res, "The asset could not be registered. Please try again.");
      if (!result.success) {
        throw new Error(result.error);
      }

      syncFromDb();
      setForm(createEmptyForm(startingLab));
      setPhotoError(null);
      setStep(1);
    } catch (err: any) {
      console.error("Asset registration failed:", err);
      setRegistrationError(err.message || "Could not reach the server. Please try again.");
    } finally {
      setSubmitted(false);
    }
  };

  return (
    <Card className="max-w-xl mx-auto">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
        <div className="flex flex-col gap-0.5">
          <CardTitle className="text-base font-semibold">New Asset</CardTitle>
          <CardDescription className="text-xs">Complete the required details for this equipment.</CardDescription>
        </div>
        <Badge variant="secondary">Step {step} of 3</Badge>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {lookupsFailed && (
          <Alert variant="destructive">
            <AlertDescription>Could not load the options. Reload the page.</AlertDescription>
          </Alert>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-name" className="text-xs font-medium text-foreground">Asset Name</Label>
              <Input
                id="intake-name"
                placeholder="e.g. MacBook Pro M3 Max"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-manufacturer" className="text-xs font-medium text-foreground">Manufacturer</Label>
                <Input
                  id="intake-manufacturer"
                  placeholder="Apple Inc."
                  value={form.manufacturer}
                  onChange={e => setForm({ ...form, manufacturer: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-serial" className="text-xs font-medium text-foreground">Serial Number</Label>
                <Input
                  id="intake-serial"
                  placeholder="SN-C02Z4..."
                  value={form.serial}
                  onChange={e => setForm({ ...form, serial: e.target.value })}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-category" className="text-xs font-medium text-foreground">Asset Category</Label>
                <select
                  id="intake-category"
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  className={SELECT_CLASS}
                >
                  {categories.map(c => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="intake-photo" className="text-xs font-medium text-foreground">Asset Photo (.jpg or .png)</Label>
                  {form.image && (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      onClick={() => setForm({ ...form, image: "" })}
                      className="h-auto p-0 text-xs text-destructive"
                    >
                      Remove Photo
                    </Button>
                  )}
                </div>
                <Input
                  id="intake-photo"
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  onChange={async e => {
                    const input = e.target;
                    const file = input.files?.[0];
                    if (!file) return;
                    setPhotoError(null);
                    if (!/\.(jpg|jpeg|png)$/i.test(file.name)) {
                      setPhotoError("Only .jpg and .png image files are allowed.");
                      input.value = "";
                      return;
                    }
                    try {
                      // TODO(M-17): the photo is sent and stored as a base64 string inside the asset row. Phase 3.
                      const photo = await compressImage(file, ASSET_PHOTO_MAX_SIDE);
                      setForm(f => ({ ...f, image: photo }));
                    } catch {
                      setPhotoError(PHOTO_UNREADABLE_MESSAGE);
                      input.value = "";
                    }
                  }}
                  className="text-xs text-muted-foreground cursor-pointer"
                />
                {photoError && (
                  <p role="alert" className="text-xs font-medium text-destructive">{photoError}</p>
                )}
                {form.image && (
                  <div className="flex items-center gap-2 bg-muted/40 p-2 rounded-md border border-border">
                    <img src={form.image} alt="Asset preview" className="size-8 object-cover rounded border border-border" />
                    <span className="text-xs text-success-subtle-foreground font-medium">Photo ready</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-procured" className="text-xs font-medium text-foreground">Procurement Date</Label>
                <Input
                  id="intake-procured"
                  type="date"
                  value={form.procured}
                  onChange={e => setForm({ ...form, procured: e.target.value })}
                  className="tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-warranty" className="text-xs font-medium text-foreground">Warranty Expiration</Label>
                <Input
                  id="intake-warranty"
                  type="date"
                  value={form.warranty}
                  onChange={e => setForm({ ...form, warranty: e.target.value })}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-funding" className="text-xs font-medium text-foreground">Funding Source</Label>
                <select
                  id="intake-funding"
                  value={form.fundingSourceId}
                  onChange={e => setForm({ ...form, fundingSourceId: e.target.value })}
                  className={SELECT_CLASS}
                >
                  <option value="">None</option>
                  {(lookups?.fundingSources ?? []).map(f => <option key={f.fundingSourceId} value={String(f.fundingSourceId)}>{f.name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-project" className="text-xs font-medium text-foreground">Owning Project</Label>
                <select
                  id="intake-project"
                  value={form.projectId}
                  onChange={e => setForm({ ...form, projectId: e.target.value })}
                  className={SELECT_CLASS}
                >
                  <option value="">None</option>
                  {(lookups?.projects ?? []).map(p => <option key={p.projectId} value={String(p.projectId)}>{p.code}: {p.name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-value" className="text-xs font-medium text-foreground">Acquisition Value (PHP)</Label>
                <Input
                  id="intake-value"
                  type="number"
                  min={0}
                  placeholder="e.g. 50000"
                  value={form.acquisitionValue || ""}
                  onChange={e => setForm({ ...form, acquisitionValue: parseFloat(e.target.value) || 0 })}
                  className="tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-lab" className="text-xs font-medium text-foreground">Home Lab</Label>
                <select
                  id="intake-lab"
                  value={form.centerId}
                  onChange={e => setForm({ ...form, centerId: e.target.value })}
                  className={SELECT_CLASS}
                >
                  {labs.map(l => (
                    <option key={l.centerId} value={String(l.centerId)}>{l.code} ({l.campusLabel})</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="intake-room" className="text-xs font-medium text-foreground">Home Room</Label>
                <Input
                  id="intake-room"
                  placeholder="e.g. G406"
                  value={form.homeRoom}
                  onChange={e => setForm({ ...form, homeRoom: e.target.value })}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-condition" className="text-xs font-medium text-foreground">Condition at Intake</Label>
              <select
                id="intake-condition"
                value={form.condition}
                onChange={e => setForm({ ...form, condition: e.target.value as AssetCondition })}
                className={SELECT_CLASS}
              >
                {(ASSET_CONDITIONS as AssetCondition[]).map(c => (
                  <option key={c} value={c}>{ASSET_CONDITION_LABELS[c]} (health score {SUGGESTED_HEALTH_SCORE[c]})</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="intake-remarks" className="text-xs font-medium text-foreground">Initial Inspection Remarks</Label>
              <Textarea
                id="intake-remarks"
                value={form.remarks || ""}
                onChange={e => setForm({ ...form, remarks: e.target.value })}
                placeholder="Notes, accessories included, or observations at intake..."
                rows={3}
                className="text-sm resize-y"
              />
            </div>
          </div>
        )}

        <Separator />

        <div className="flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>Back</Button>
          ) : <div />}

          {step < 3 ? (
            <Button type="button" onClick={() => setStep(step + 1)} disabled={!form.name || !form.serial}>
              Continue to Step {step + 1}
            </Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={submitted}>
              {submitted ? "Saving..." : "Register Asset"}
            </Button>
          )}
        </div>

        {registrationError && (
          <Alert variant="destructive">
            <AlertDescription>{registrationError}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
