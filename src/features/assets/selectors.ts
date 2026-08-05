export interface AssetFilters {
  criticality: string;
  query: string;
  status: string;
}

interface FilterableAsset {
  criticality: string;
  name: string;
  status: string;
}

export function filterAssets<T extends FilterableAsset>(
  assets: readonly T[],
  filters: AssetFilters,
): T[] {
  const normalizedQuery = filters.query.trim().toLocaleLowerCase("fr");

  return assets.filter((asset) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      asset.name.toLocaleLowerCase("fr").includes(normalizedQuery);
    const matchesStatus =
      filters.status === "all" || asset.status === filters.status;
    const matchesCriticality =
      filters.criticality === "all" ||
      asset.criticality === filters.criticality;

    return matchesQuery && matchesStatus && matchesCriticality;
  });
}
