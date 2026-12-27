/**
 * Inspection fields: the condition and the remarks TSG writes when a step files an inspection (receiving an asset for
 * maintenance, completing the work, marking an asset found, a routine inspection).
 * Layer: feature component. Called by features/repairs/RepairProgressDialog.tsx, features/assets/AssetDetailModal.tsx,
 * and features/inspections/InspectionQueue.tsx.
 * Calls nothing: the caller sends the inspection through its own api function.
 * Used by: TSG maintenance receipt and completion, Missing and Found, and the routine queue.
 */
import { useId } from "react";
import { ASSET_CONDITIONS, ASSET_CONDITION_LABELS, SUGGESTED_HEALTH_SCORE, type AssetCondition } from "@shared/enums/assetCondition";
import type { InspectionInput } from "@shared/types/assets";
import { Label } from "@web/components/ui/label";
import { Textarea } from "@web/components/ui/textarea";

/** What the fields hold while TSG types. */
export interface InspectionFieldsValue {
  condition: AssetCondition;
  remarks: string;
}

/** The fields' value when a form opens. */
export const EMPTY_INSPECTION: InspectionFieldsValue = { condition: "OPERATIONAL", remarks: "" };

/**
 * Turns the fields into the body part the server reads (InspectionInput), with the health score the form suggests for
 * the condition.
 *
 * @param value what the fields hold
 */
export function toInspectionInput(value: InspectionFieldsValue): InspectionInput {
  return { condition: value.condition, healthScore: SUGGESTED_HEALTH_SCORE[value.condition], remarks: value.remarks.trim() || null };
}

/**
 * The condition select, with the suggested health score of each condition, and the remarks box (at most 255 characters).
 *
 * @param value what the fields hold
 * @param onChange called with the new value on every change
 * @param heading the label above the select, for example "Condition on arrival"
 */
export function InspectionFields({
  value,
  onChange,
  heading,
}: {
  value: InspectionFieldsValue;
  onChange: (next: InspectionFieldsValue) => void;
  heading: string;
}) {
  const uid = useId();
  const conditionId = `${uid}-condition`;
  const remarksId = `${uid}-remarks`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={conditionId} className="text-xs font-medium text-foreground">{heading}</Label>
        <select
          id={conditionId}
          value={value.condition}
          onChange={e => onChange({ ...value, condition: e.target.value as AssetCondition })}
          className="flex h-9 w-full rounded-md border border-input bg-input-background px-3 py-1.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
        >
          {ASSET_CONDITIONS.map(c => (
            <option key={c} value={c}>
              {ASSET_CONDITION_LABELS[c as AssetCondition]} (health score {SUGGESTED_HEALTH_SCORE[c as AssetCondition]})
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={remarksId} className="text-xs font-medium text-foreground">Inspection remarks (optional)</Label>
        <Textarea
          id={remarksId}
          value={value.remarks}
          onChange={e => onChange({ ...value, remarks: e.target.value })}
          maxLength={255}
          rows={3}
          placeholder="What you found when you checked it."
          className="text-sm resize-y"
        />
      </div>
    </div>
  );
}
