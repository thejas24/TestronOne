import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/errors";
import type { CompanyDetail } from "@/api/companies";
import { notify } from "@/lib/notify";

/** A company write: puts the returned company in the cache and refreshes the lists that show it. */
export function useCompanyMutation<TArg>(fn: (arg: TArg) => Promise<{ company: CompanyDetail }>, onDone?: () => void, success?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: ({ company }) => {
      qc.setQueryData(["company", company.id], { company });
      void qc.invalidateQueries({ queryKey: ["companies"] });
      void qc.invalidateQueries({ queryKey: ["company-leads"] });
      if (success) notify.success(success);
      onDone?.();
    },
    onError: (e) => notify.error(e instanceof ApiError && e.status === 409 ? "Changed by someone else" : "Action failed", e instanceof Error ? e.message : undefined),
  });
}
