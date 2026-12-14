export const RESOLUTION_PAGE_SIZE = 25;

export type ResolutionFilters = {
  page: number;
  size: 25 | 50;
  q: string;
  family: string;
  cluster: string;
  skill: string;
  status: "open" | "pending" | "confirmed" | "closed" | "all" | "no_matching_skill";
  resolver: "all" | "yes" | "no";
};

const statuses = new Set(["open", "pending", "confirmed", "closed", "all"]);

export function parseResolutionFilters(input: Record<string, string | undefined>): ResolutionFilters {
  const parsedPage = Number.parseInt(input.page ?? "1", 10);
  return {
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    size: input.size === "50" ? 50 : 25,
    q: (input.q ?? "").trim().slice(0, 100),
    family: (input.family ?? "").trim().slice(0, 120),
    cluster: (input.cluster ?? "").trim().slice(0, 120),
    skill: (input.skill ?? "").trim().slice(0, 120),
    status: statuses.has(input.status ?? "") ? input.status as ResolutionFilters["status"] : "open",
    resolver: input.resolver === "yes" || input.resolver === "no" ? input.resolver : "all",
  };
}

export function resolutionHref(filters: ResolutionFilters, page = filters.page) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.family) params.set("family", filters.family);
  if (filters.cluster) params.set("cluster", filters.cluster);
  if (filters.skill) params.set("skill", filters.skill);
  if (filters.status !== "open") params.set("status", filters.status);
  if (filters.resolver !== "all") params.set("resolver", filters.resolver);
  if (filters.size !== RESOLUTION_PAGE_SIZE) params.set("size", String(filters.size));
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/admin/canonical-mappings${suffix ? `?${suffix}` : ""}`;
}

/** Keep review actions on the same bounded resolver filter; reject external
 * destinations and strip message or unrecognised query parameters. */
export function resolutionActionHref(returnTo: string, kind: "saved" | "error", detail: string): string {
  let filters = parseResolutionFilters({});
  try {
    const url = new URL(returnTo, "https://resolver.invalid");
    if (url.origin === "https://resolver.invalid" && url.pathname === "/admin/canonical-mappings")
      filters = parseResolutionFilters(Object.fromEntries(url.searchParams));
  } catch { /* Use the resolver home for malformed destinations. */ }
  const url = new URL(resolutionHref(filters), "https://resolver.invalid");
  url.searchParams.set(kind, detail);
  return url.pathname + url.search;
}
