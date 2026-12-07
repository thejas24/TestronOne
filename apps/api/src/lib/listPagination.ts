export const LIST_PAGE_SIZE = 500;

export type PaginatedListMeta = {
  total: number;
  page: number;
  perPage: number;
};

export function parseListPage(raw: unknown): number | "invalid" {
  if (raw === undefined || raw === null || raw === "") {
    return 1;
  }
  if (typeof raw !== "string") {
    return "invalid";
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return 1;
  }
  const page = Number(trimmed);
  if (!Number.isInteger(page) || page < 1) {
    return "invalid";
  }
  return page;
}

export function listPaginationMeta(total: number, page: number): PaginatedListMeta {
  return {
    total,
    page,
    perPage: LIST_PAGE_SIZE,
  };
}
