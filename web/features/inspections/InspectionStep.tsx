/**
 * Shared inspection step component.
 * Layer: feature component. Called by IntakeWizard, LoanReleaseDialog, and LoanReceiveDialog.
 * Calls: useLookups (for metricsByCategory), components/ui/.
 * Used by: Staff asset registration, TSG loan release, and TSG loan return inspection.
 */
import { useId } from "react";
import { Label } from "@web/components/ui/label";
import { Input } from "@web/components/ui/input";
import { Textarea } from "@web/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@web/components/ui/select";
import {
  ASSET_CONDITIONS,
  ASSET_CONDITION_LABELS,
  SUGGESTED_HEALTH_SCORE,
  type AssetCondition,
} from "@shared/enums/assetCondition";
import { useFormLookups } from "@web/features/lookups/useLookups";

/** Inspection fields collected during intake, loan release, and return receipt. */
export interface InspectionStepValue {
  condition: AssetCondition;
  healthScore: number;
  missingAccessories?: string;
  remarks?: string;
  metrics?: { metricId: number; value: number }[];
}

/** Props for InspectionStep. */
export interface InspectionStepProps {
  /** The asset's category code, used to load category-specific metrics from lookups. */
  category?: string;
  /** Current inspection state. */
  value: InspectionStepValue;
  /** Callback fired when any inspection field changes. */
  onChange: (next: InspectionStepValue) => void;
  /** Optional flag to disable input fields. */
  disabled?: boolean;
}

/**
 * Renders standard inspection inputs: condition dropdown, health score,
 * missing accessories, remarks, and dynamic category metrics.
 */
export function InspectionStep({
  category,
  value,
  onChange,
  disabled = false,
}: InspectionStepProps) {
  const { lookups } = useFormLookups();
  const uid = useId();

  const handleConditionChange = (condition: AssetCondition) => {
    const suggestedScore = SUGGESTED_HEALTH_SCORE[condition] ?? 100;
    onChange({
      ...value,
      condition,
      healthScore: suggestedScore,
    });
  };

  const handleHealthScoreChange = (scoreStr: string) => {
    const parsed = parseInt(scoreStr, 10);
    const score = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(100, parsed));
    onChange({
      ...value,
      healthScore: score,
    });
  };

  const handleMetricValueChange = (metricId: number, metricValue: number) => {
    const currentMetrics = value.metrics ?? [];
    const existingIndex = currentMetrics.findIndex((m) => m.metricId === metricId);
    let nextMetrics: { metricId: number; value: number }[];

    if (existingIndex >= 0) {
      nextMetrics = currentMetrics.map((m) =>
        m.metricId === metricId ? { ...m, value: metricValue } : m
      );
    } else {
      nextMetrics = [...currentMetrics, { metricId, value: metricValue }];
    }

    onChange({
      ...value,
      metrics: nextMetrics,
    });
  };

  const categoryMetrics = category && lookups?.metricsByCategory
    ? lookups.metricsByCategory[category] ?? []
    : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Condition select */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-condition`} className="text-xs font-medium text-foreground">Condition</Label>
          <Select
            value={value.condition}
            disabled={disabled}
            onValueChange={(v) => handleConditionChange(v as AssetCondition)}
          >
            <SelectTrigger id={`${uid}-condition`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(ASSET_CONDITIONS as AssetCondition[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {ASSET_CONDITION_LABELS[c]} (suggested score {SUGGESTED_HEALTH_SCORE[c]})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Health Score input */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-health`} className="text-xs font-medium text-foreground">Health Score (0-100)</Label>
          <Input
            id={`${uid}-health`}
            type="number"
            min={0}
            max={100}
            disabled={disabled}
            value={value.healthScore ?? ""}
            onChange={(e) => handleHealthScoreChange(e.target.value)}
            placeholder="Score 0 to 100"
            className="tabular-nums"
          />
        </div>
      </div>

      {/* Missing Accessories */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-accessories`} className="text-xs font-medium text-foreground">Missing Accessories</Label>
        <Input
          id={`${uid}-accessories`}
          type="text"
          disabled={disabled}
          value={value.missingAccessories ?? ""}
          onChange={(e) => onChange({ ...value, missingAccessories: e.target.value })}
          placeholder="Leave blank if all accessories and cables are present"
        />
      </div>

      {/* Remarks */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-remarks`} className="text-xs font-medium text-foreground">Inspection Remarks</Label>
        <Textarea
          id={`${uid}-remarks`}
          rows={3}
          disabled={disabled}
          value={value.remarks ?? ""}
          onChange={(e) => onChange({ ...value, remarks: e.target.value })}
          placeholder="Technical observations, physical wear, notes, or issues observed..."
          className="text-sm"
        />
      </div>

      {/* Category Benchmark Metrics if defined */}
      {categoryMetrics.length > 0 && (
        <div className="pt-3 border-t border-border flex flex-col gap-3">
          <p className="text-xs font-semibold text-foreground">Category Metrics ({category})</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {categoryMetrics.map((m) => {
              const currentVal = value.metrics?.find((entry) => entry.metricId === m.metricId)?.value ?? "";
              const metricInputId = `${uid}-metric-${m.metricId}`;
              return (
                <div key={m.metricId} className="flex flex-col gap-1.5">
                  <Label htmlFor={metricInputId} className="text-xs font-medium text-muted-foreground">
                    {m.name} {m.unit ? `(${m.unit})` : ""}
                  </Label>
                  <Input
                    id={metricInputId}
                    type="number"
                    disabled={disabled}
                    value={currentVal}
                    onChange={(e) =>
                      handleMetricValueChange(m.metricId, parseFloat(e.target.value) || 0)
                    }
                    placeholder={`Measured ${m.name}`}
                    className="tabular-nums"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
