/**
 * App root: wraps the router in the state, motion, and tooltip providers every screen relies on.
 * Layer: shared (app shell). Called by web/main.tsx.
 * Calls: state/session.tsx, state/serverData.tsx, state/pendingSignUps.tsx, components/ui/tooltip.tsx, app/routes.tsx.
 * Used by: every role.
 */
import { RouterProvider } from "react-router";
import { MotionConfig } from "motion/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "@web/state/session";
import { ServerDataProvider } from "@web/state/serverData";
import { PendingSignUpsProvider } from "@web/state/pendingSignUps";
import { TooltipProvider } from "@web/components/ui/tooltip";
import { router } from "./routes";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/**
 * Renders the router inside the state, motion, and tooltip providers.
 */
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={200}>
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <ServerDataProvider>
              <PendingSignUpsProvider>
                <RouterProvider router={router} />
              </PendingSignUpsProvider>
            </ServerDataProvider>
          </SessionProvider>
        </QueryClientProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}
