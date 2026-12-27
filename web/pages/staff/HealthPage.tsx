/**
 * Staff Analytics: the page around the Staff analytics view.
 * Layer: page. Called by app/routes.tsx at /staff/analytics.
 * Calls: features/analytics/staff/StaffAnalyticsView.tsx.
 * Used by: Staff.
 */
import StaffAnalyticsView from "@web/features/analytics/staff/StaffAnalyticsView";
import { Wrench } from "lucide-react";

/** Shows the page title and StaffAnalyticsView. Takes no props. */
export function HealthPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold text-foreground tracking-tight flex items-center gap-2 mb-1">
          <Wrench className="size-5 text-primary shrink-0" aria-hidden="true" />
          <span>Analytics</span>
        </h1>
        <p className="text-sm text-muted-foreground">Repairs, condition, warranties, and inspections.</p>
      </div>

      <StaffAnalyticsView />
    </div>
  );
}
