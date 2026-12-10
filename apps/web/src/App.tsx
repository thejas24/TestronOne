import { useState } from "react";
import { Toaster } from "sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import { createQueryClient } from "@/app/query-client";
import { AppErrorBoundary } from "@/app/error-boundary";
import { SessionProvider } from "@/context/session-context";
import { ThemeProvider, useTheme } from "@/context/theme-context";
import { router } from "@/app/router";
import { TooltipProvider } from "@/components/ui/tooltip";

// FE-DS.2B (item 10): the real, app-wide Sonner mount — distinct from the dev-only preview
// pages' own <Toaster>, which never ships in production (see router.tsx). Reads the app's own
// theme context so toasts match light/dark rather than following the OS preference sonner
// defaults to, and uses the same semantic radius/shadow tokens as every other floating surface.
function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      richColors
      position="top-right"
      toastOptions={{ className: "rounded-md shadow-floating" }}
    />
  );
}

export function App() {
  const [queryClient] = useState(createQueryClient);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <ThemeProvider>
            <TooltipProvider delayDuration={300}>
              <AppToaster />
              <RouterProvider router={router} />
            </TooltipProvider>
          </ThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
