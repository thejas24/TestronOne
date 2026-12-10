import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router";
import { createQueryClient } from "@/app/query-client";
import { AppErrorBoundary } from "@/app/error-boundary";
import { SessionProvider } from "@/context/session-context";
import { router } from "@/app/router";

export function App() {
  const [queryClient] = useState(createQueryClient);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
