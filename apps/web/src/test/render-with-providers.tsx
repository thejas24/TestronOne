import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { SessionProvider } from "@/context/session-context";
import { ThemeProvider } from "@/context/theme-context";

/** Shared test harness — one QueryClient + SessionProvider + router per render, matching
 *  the real provider nesting in App.tsx, without pulling in the full browser router. */
export function renderWithProviders(children: ReactNode, { initialEntries = ["/"] }: { initialEntries?: string[] } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return {
    queryClient,
    tree: (
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <ThemeProvider>
            <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
          </ThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    ),
  };
}

export function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "",
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  } as Response;
}
