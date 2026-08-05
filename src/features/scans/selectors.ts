export interface ScanFilters {
  query: string;
  status: string;
  type: string;
}

interface FilterableScan {
  name: string;
  status: string;
  type: string;
}

export function filterScans<T extends FilterableScan>(
  scans: readonly T[],
  filters: ScanFilters,
): T[] {
  const normalizedQuery = filters.query.trim().toLocaleLowerCase("fr");

  return scans.filter((scan) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      scan.name.toLocaleLowerCase("fr").includes(normalizedQuery);
    const matchesStatus =
      filters.status === "all" || scan.status === filters.status;
    const matchesType = filters.type === "all" || scan.type === filters.type;

    return matchesQuery && matchesStatus && matchesType;
  });
}
