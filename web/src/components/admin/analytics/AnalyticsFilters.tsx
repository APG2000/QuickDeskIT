import { useMemo, useState } from "react";
import { ChevronRight, Search, Building2, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AnalyticsFilters } from "@/Services/AnalyticsService";
import type { Service } from "@/types/types";
import type { FullCategoryReponse } from "@/types/types";
import type { WorkerWithSpecializations } from "@/types/workerProfile";
import { get_categories } from "@/Services/CategoryService";

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400";

function flatAll(cats: FullCategoryReponse[]): FullCategoryReponse[] {
  const out: FullCategoryReponse[] = [];
  function walk(n: FullCategoryReponse) {
    out.push(n);
    (n.children ?? []).forEach(walk);
  }
  cats.forEach(walk);
  return out;
}

function hasMatch(node: FullCategoryReponse, matchingIds: Set<number>): boolean {
  if (matchingIds.has(node.id)) return true;
  return (node.children ?? []).some((c) => hasMatch(c, matchingIds));
}

// ---------------------------------------------------------------------------
// Scope label — mostra o que está seleccionado
// ---------------------------------------------------------------------------

function ScopeLabel({
  serviceID,
  categoryID,
  services,
  categories,
}: {
  serviceID: number | undefined;
  categoryID: number | undefined;
  services: Service[];
  categories: FullCategoryReponse[];
}) {
  if (!serviceID) {
    return <span className="text-gray-400 text-sm">All services & categories</span>;
  }

  const svc = services.find((s) => s.id === serviceID);
  const svcName = svc?.name ?? `Service #${serviceID}`;

  if (!categoryID) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700">
        {svcName}
      </span>
    );
  }

  const cat = flatAll(categories).find((c) => c.id === categoryID);
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-orange-700">
      {svcName}
      <ChevronRight className="h-3 w-3" />
      {cat?.name ?? `Category #${categoryID}`}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Recursive category node
// ---------------------------------------------------------------------------

function CategoryNode({
  node,
  depth,
  selectedCategoryID,
  collapsed,
  onToggleCollapse,
  onSelect,
  matchingIds,
  isSearching,
}: {
  node: FullCategoryReponse;
  depth: number;
  selectedCategoryID: number | undefined;
  collapsed: Set<number>;
  onToggleCollapse: (id: number) => void;
  onSelect: (categoryID: number, serviceID: number) => void;
  matchingIds: Set<number> | null;
  isSearching: boolean;
}) {
  const children = node.children ?? [];
  const isParent = children.length > 0;
  const isCollapsed = collapsed.has(node.id) && !isSearching;
  const isSelected = selectedCategoryID === node.id;
  const isHighlighted = isSearching && matchingIds?.has(node.id);

  if (isSearching && matchingIds && !hasMatch(node, matchingIds)) return null;

  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <div
        className={`flex items-center gap-1.5 py-1.5 px-2 rounded mx-1 my-0.5 transition-colors
          ${isSelected
            ? "bg-orange-100 text-orange-700"
            : isHighlighted
            ? "bg-orange-50"
            : "hover:bg-gray-50"
          }`}
      >
        {isParent ? (
          <button
            type="button"
            onClick={() => onToggleCollapse(node.id)}
            className="shrink-0 text-gray-400 hover:text-gray-700"
          >
            <ChevronRight
              className={`h-4 w-4 transition-transform ${isCollapsed ? "" : "rotate-90"}`}
            />
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => onSelect(node.id, node.serviceID)}
          className={`flex-1 text-left text-sm select-none
            ${isParent ? "font-medium" : "font-normal"}
            ${isSelected ? "text-orange-700 font-semibold" : "text-gray-700"}`}
        >
          {node.name}
        </button>

        {isSelected && (
          <span className="text-xs text-orange-500 font-medium shrink-0">✓</span>
        )}
      </div>

      {!isCollapsed &&
        isParent &&
        children.map((child) => (
          <CategoryNode
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedCategoryID={selectedCategoryID}
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
            onSelect={onSelect}
            matchingIds={matchingIds}
            isSearching={isSearching}
          />
        ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Scope tree — serviços + categorias navegáveis
// ---------------------------------------------------------------------------

function ScopeTree({
  services,
  categories,
  selectedServiceID,
  selectedCategoryID,
  onSelectAll,
  onSelectService,
  onSelectCategory,
}: {
  services: Service[];
  categories: FullCategoryReponse[];
  selectedServiceID: number | undefined;
  selectedCategoryID: number | undefined;
  onSelectAll: () => void;
  onSelectService: (serviceID: number) => void;
  onSelectCategory: (categoryID: number, serviceID: number) => void;
}) {
  const [search, setSearch]       = useState("");
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());

  const matchingIds = useMemo<Set<number> | null>(() => {
    if (!search.trim()) return null;
    const t = search.toLowerCase();
    return new Set(
      flatAll(categories)
        .filter((c) => c.name.toLowerCase().includes(t))
        .map((c) => c.id),
    );
  }, [search, categories]);

  const isSearching = search.trim().length > 0;

  const toggleCollapse = (id: number) =>
    setCollapsed((prev) => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });

  // Agrupar categorias raiz por serviceID
  const rootsByService = useMemo(() => {
    const roots = categories.filter((c) => c.parentID === null);
    const map = new Map<number, FullCategoryReponse[]>();
    for (const r of roots) {
      if (!map.has(r.serviceID)) map.set(r.serviceID, []);
      map.get(r.serviceID)!.push(r);
    }
    return map;
  }, [categories]);

  const isAllSelected = !selectedServiceID && !selectedCategoryID;

  return (
    <div className="flex flex-col gap-2">
      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          className="pl-9 h-9 text-sm"
          placeholder="Search categories…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {isSearching && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Tree */}
      <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white text-sm">

        {/* All option */}
        {!isSearching && (
          <button
            type="button"
            onClick={onSelectAll}
            className={`flex w-full items-center gap-2 px-3 py-2 border-b border-gray-100 transition-colors
              ${isAllSelected
                ? "bg-orange-50 text-orange-700 font-semibold"
                : "text-gray-500 hover:bg-gray-50"
              }`}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            Organization-wide (fallback)
          </button>
        )}

        {/* Services + categories */}
        {services.map((svc) => {
          const roots = rootsByService.get(svc.id) ?? [];

          if (isSearching && matchingIds) {
            const anyMatch = roots.some((r) => hasMatch(r, matchingIds));
            if (!anyMatch) return null;
          }

          const isSvcSelected = selectedServiceID === svc.id && !selectedCategoryID;
          const isSvcCollapsed = collapsed.has(-svc.id) && !isSearching;

          return (
            <div key={svc.id}>
              <div
                className={`flex items-center gap-1 px-2 py-1.5 border-b border-gray-100
                  ${isSvcSelected ? "bg-blue-50" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => toggleCollapse(-svc.id)}
                  className="p-0.5 text-gray-400 hover:text-gray-700"
                >
                  <ChevronRight
                    className={`h-4 w-4 transition-transform ${isSvcCollapsed ? "" : "rotate-90"}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectService(svc.id)}
                  className={`flex-1 text-left text-sm font-semibold px-1 py-0.5 rounded transition-colors
                    ${isSvcSelected ? "text-blue-700" : "text-gray-800 hover:text-blue-600"}`}
                >
                  {svc.name}
                </button>
                {isSvcSelected && (
                  <span className="text-xs text-blue-500 font-medium pr-1">selected</span>
                )}
              </div>

              {!isSvcCollapsed &&
                roots.map((root) => (
                  <CategoryNode
                    key={root.id}
                    node={root}
                    depth={1}
                    selectedCategoryID={selectedCategoryID}
                    collapsed={collapsed}
                    onToggleCollapse={toggleCollapse}
                    onSelect={onSelectCategory}
                    matchingIds={matchingIds}
                    isSearching={isSearching}
                  />
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface AnalyticsFiltersProps {
  filters: AnalyticsFilters;
  onChange: (filters: AnalyticsFilters) => void;
  onReset: () => void;
  services: Service[];
  workers: WorkerWithSpecializations[];
}

export function AnalyticsFiltersPanel({
  filters,
  onChange,
  onReset,
  services,
  workers,
}: AnalyticsFiltersProps) {

  const { data: categories = [] } = useQuery<FullCategoryReponse[]>({
    queryKey: ["categories"],
    queryFn: () => get_categories() as Promise<FullCategoryReponse[]>,
    staleTime: 5 * 60 * 1000,
  });

  const handleSelectAll = () =>
    onChange({ ...filters, service_id: undefined, category_id: undefined });

  const handleSelectService = (serviceID: number) =>
    onChange({ ...filters, service_id: serviceID, category_id: undefined });

  const handleSelectCategory = (categoryID: number, serviceID: number) =>
    onChange({ ...filters, service_id: serviceID, category_id: categoryID });

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-gray-500">
          Filters
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="text-xs text-gray-500 hover:text-gray-800"
        >
          Reset
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">

        {/* Col 1 — Date range */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">From</label>
            <Input
              type="date"
              value={filters.date_from ?? ""}
              onChange={(e) =>
                onChange({ ...filters, date_from: e.target.value || undefined })
              }
              className="h-9 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">To</label>
            <Input
              type="date"
              value={filters.date_to ?? ""}
              onChange={(e) =>
                onChange({ ...filters, date_to: e.target.value || undefined })
              }
              className="h-9 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Priority</label>
            <select
              className={SELECT_CLASS}
              value={filters.priority ?? ""}
              onChange={(e) =>
                onChange({ ...filters, priority: e.target.value || undefined })
              }
            >
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Worker</label>
            <select
              className={SELECT_CLASS}
              value={filters.worker_id ?? ""}
              onChange={(e) =>
                onChange({ ...filters, worker_id: e.target.value || undefined })
              }
            >
              <option value="">All workers</option>
              {workers.map((w) => (
                <option key={w.profile.workerID} value={w.profile.workerID}>
                  {w.profile.workerName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Col 2-4 — Scope tree */}
        <div className="flex flex-col gap-2 lg:col-span-1 xl:col-span-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-600">
              Service / Category
            </label>
            <ScopeLabel
              serviceID={filters.service_id}
              categoryID={filters.category_id}
              services={services}
              categories={categories}
            />
          </div>
          <ScopeTree
            services={services}
            categories={categories}
            selectedServiceID={filters.service_id}
            selectedCategoryID={filters.category_id}
            onSelectAll={handleSelectAll}
            onSelectService={handleSelectService}
            onSelectCategory={handleSelectCategory}
          />
        </div>

      </div>
    </div>
  );
}