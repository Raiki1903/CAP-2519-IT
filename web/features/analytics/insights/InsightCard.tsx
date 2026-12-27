/**
 * Insight item: one advice note with its priority, issue, and suggested next step, a Why section with the evidence and
 * other options, and a Dismiss button in the top right corner. Read-only: no button starts a workflow.
 * Layer: feature component. Called by InsightsPanel.tsx. Calls insightPriorityStyles.ts and components/ui (badge, button).
 * Used by: the Insights section of the Staff, Lab Head, and Director analytics.
 */
import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { Insight } from "@shared/types/analytics";
import { Badge } from "@web/components/ui/badge";
import { Button } from "@web/components/ui/button";
import { cn } from "@web/components/ui/utils";
import { INSIGHT_PRIORITY_LABELS, insightPriorityBadgeClass } from "./insightPriorityStyles";

interface InsightCardProps {
  insight: Insight;
  /** The title of the related chart, when that chart is on the page. Nothing is shown without it. */
  chartTitle?: string;
  /** Hides this card until the page reloads. The panel keeps the list; nothing is saved. */
  onDismiss: (id: string) => void;
}

/**
 * Renders one insight row. Every word comes from the server; the item only lays it out.
 *
 * @param insight the note
 * @param chartTitle the related chart on this page, if any
 * @param onDismiss called with the insight's id when Dismiss is clicked
 */
export function InsightCard({ insight, chartTitle, onDismiss }: InsightCardProps) {
  const [showWhy, setShowWhy] = useState(false);

  return (
    <div className="flex flex-col gap-1.5 py-3 first:pt-1 last:pb-1 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <Badge variant="outline" className={cn("text-xs", insightPriorityBadgeClass(insight.priority))}>
            {INSIGHT_PRIORITY_LABELS[insight.priority]}
          </Badge>
          <h3 className="text-xs font-semibold text-foreground">{insight.title}</h3>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">{insight.assetTag}</span>
          <span className="text-xs text-muted-foreground">({insight.labCode})</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-2 -mt-1 shrink-0 px-2 text-xs text-muted-foreground"
          onClick={() => onDismiss(insight.id)}
          aria-label={`Dismiss ${insight.title} for ${insight.assetTag}`}
        >
          <X className="size-3.5" aria-hidden="true" />
          Dismiss
        </Button>
      </div>
      <p className="text-xs text-foreground leading-relaxed">{insight.issue}</p>
      <p className="text-xs text-muted-foreground leading-relaxed">
        <span className="font-medium text-foreground">Suggested: </span>
        {insight.preferredAction}
      </p>
      {chartTitle && (
        <p className="text-xs text-muted-foreground">Related chart: {chartTitle}</p>
      )}

      <div>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 px-2 text-xs font-medium text-primary"
          aria-expanded={showWhy}
          onClick={() => setShowWhy(open => !open)}
        >
          {showWhy ? <ChevronUp className="size-3.5" aria-hidden="true" /> : <ChevronDown className="size-3.5" aria-hidden="true" />}
          Why
        </Button>
      </div>

      {showWhy && (
        <div className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 text-xs">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {insight.evidence.map(row => (
              <div key={`${row.label}:${row.value}`} className="contents">
                <dt className="font-medium text-foreground">{row.label}</dt>
                <dd className="text-muted-foreground tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
          {insight.alternatives.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="font-medium text-foreground">Other options</p>
              <ol className="list-decimal flex flex-col gap-0.5 pl-4 text-muted-foreground">
                {insight.alternatives.map(alternative => (
                  <li key={alternative.rank}>{alternative.text}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
