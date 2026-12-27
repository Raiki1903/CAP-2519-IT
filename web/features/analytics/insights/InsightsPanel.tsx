/**
 * Insights panel: the advice notes for the signed-in role, as one block at the top of an Analytics page. A header row
 * (icon, title, description, count badge, Collapse or Expand) in the same pattern as the Operations Board, and
 * three sections side by side: High, Medium, and Planning. Read-only; Dismiss hides an item until the page reloads, and
 * Collapse or Expand is component state too.
 * Layer: feature component. Called by StaffAnalyticsView, LabHeadAnalyticsView, and DirectorAnalyticsView.
 * Calls api/analytics.api.ts getInsights(), InsightCard.tsx, and insightPriorityStyles.ts.
 * Used by: TSG Staff, Secretary, Lab Head, Director.
 * The panel never blocks the page: it has its own loading and error states, so the charts show either way.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Lightbulb } from "lucide-react";
import type { Insight, InsightChartKey, InsightPriority } from "@shared/types/analytics";
import * as analyticsApi from "@web/api/analytics.api";
import { Badge } from "@web/components/ui/badge";
import { Button } from "@web/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@web/components/ui/card";
import { Skeleton } from "@web/components/ui/skeleton";
import { cn } from "@web/components/ui/utils";
import { InsightCard } from "./InsightCard";
import { INSIGHT_PRIORITY_LABELS, insightPriorityBadgeClass } from "./insightPriorityStyles";

const NONE_MESSAGE = "No insights right now.";
const ERROR_MESSAGE = "Insights are currently unavailable.";

/** The sections, left to right. Planning is the strategic one. */
const SECTIONS: InsightPriority[] = ["HIGH", "MEDIUM", "PLANNING"];

interface InsightsPanelProps {
  /** One lab, for the Staff and Director views that can pick a lab. A Lab Head sends none. */
  centerId?: number | null;
  /** The charts on this page, by insight chart key, with their titles. A card names its chart only if it is listed. */
  charts?: Partial<Record<InsightChartKey, string>>;
}

/** Placeholder rows while the notes load. */
function InsightsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading insights">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  );
}

/**
 * Loads the insights once and shows them in three sections by priority.
 *
 * @param centerId the lab to read, or none
 * @param charts the charts on this page, for the "Related chart" line
 */
export function InsightsPanel({ centerId = null, charts = {} }: InsightsPanelProps) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [isOpen, setIsOpen] = useState(true);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["analytics-insights", centerId],
    queryFn: () => analyticsApi.getInsights(centerId),
    retry: false,
  });

  const dismiss = (id: string) => setDismissed(previous => new Set(previous).add(id));
  const shown: Insight[] = (data?.insights ?? []).filter(insight => !dismissed.has(insight.id));

  return (
    <section aria-label="Insights">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Lightbulb className="size-5 text-primary" aria-hidden="true" />
              Insights
            </CardTitle>
            <CardDescription className="text-xs">
              Notes on what may need attention, from the records.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {data && (
              <Badge variant="secondary" className="tabular-nums">
                {shown.length} {shown.length === 1 ? "Insight" : "Insights"}
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              aria-expanded={isOpen}
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
              {isOpen ? "Collapse" : "Expand"}
            </Button>
          </div>
        </CardHeader>

        {isOpen && (
          <CardContent className="pt-0">
            {isLoading && <InsightsSkeleton />}
            {isError && <p className="text-sm text-muted-foreground">{ERROR_MESSAGE}</p>}
            {data &&
              (shown.length === 0 ? (
                <p className="text-sm text-muted-foreground">{NONE_MESSAGE}</p>
              ) : (
                <div className="grid grid-cols-1 divide-y divide-border border-t border-border pt-3 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                  {SECTIONS.map(priority => {
                    const items = shown.filter(insight => insight.priority === priority);
                    return (
                      <div
                        key={priority}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 lg:px-4 lg:py-0 lg:first:pl-0 lg:last:pr-0"
                        aria-label={`${INSIGHT_PRIORITY_LABELS[priority]} insights`}
                      >
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-border">
                          <span className="text-sm font-semibold text-foreground">{INSIGHT_PRIORITY_LABELS[priority]}</span>
                          <Badge variant="outline" className={cn("tabular-nums", insightPriorityBadgeClass(priority))}>
                            {items.length}
                          </Badge>
                        </div>
                        {/* Fixed height, about two items; the rest scrolls. */}
                        <div className="h-72 overflow-y-auto pr-1 divide-y divide-border">
                          {items.length === 0 ? (
                            <p className="py-3 text-xs text-muted-foreground">None</p>
                          ) : (
                            items.map(insight => (
                              <InsightCard key={insight.id} insight={insight} chartTitle={charts[insight.chartKey]} onDismiss={dismiss} />
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
          </CardContent>
        )}
      </Card>
    </section>
  );
}
