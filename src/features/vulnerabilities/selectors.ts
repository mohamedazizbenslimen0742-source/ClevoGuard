export interface VulnerabilityFilters {
  assetId: string;
  query: string;
  severity: string;
  sort: "cvss-asc" | "cvss-desc" | "title-asc" | "title-desc";
  status: string;
}

interface FilterableVulnerability {
  assetId: string;
  cves: readonly string[];
  cvss: number;
  severity: string;
  status: string;
  title: string;
}

export function filterAndSortVulnerabilities<T extends FilterableVulnerability>(
  vulnerabilities: readonly T[],
  filters: VulnerabilityFilters,
): T[] {
  const normalizedQuery = filters.query.trim().toLocaleLowerCase("fr");

  return vulnerabilities
    .filter((vulnerability) => {
      const searchableText =
        `${vulnerability.title} ${vulnerability.cves.join(" ")}`.toLocaleLowerCase(
          "fr",
        );
      const matchesQuery =
        normalizedQuery.length === 0 ||
        searchableText.includes(normalizedQuery);
      const matchesAsset =
        filters.assetId === "all" || vulnerability.assetId === filters.assetId;
      const matchesSeverity =
        filters.severity === "all" ||
        vulnerability.severity === filters.severity;
      const matchesStatus =
        filters.status === "all" || vulnerability.status === filters.status;

      return matchesQuery && matchesAsset && matchesSeverity && matchesStatus;
    })
    .sort((left, right) => {
      switch (filters.sort) {
        case "cvss-asc":
          return left.cvss - right.cvss;
        case "title-asc":
          return left.title.localeCompare(right.title, "fr");
        case "title-desc":
          return right.title.localeCompare(left.title, "fr");
        case "cvss-desc":
          return right.cvss - left.cvss;
      }
    });
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): T[] {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const start = (safePage - 1) * safePageSize;

  return items.slice(start, start + safePageSize);
}
