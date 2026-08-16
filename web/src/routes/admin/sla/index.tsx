import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSLARules, getSLARuleLevel, type SLARule } from "@/Services/SlaService";
import { ServicesCatalog } from "@/Services/ServicesCatalog";
import { SlaRulesTable } from "@/components/admin/sla/SlaRulesTable";
import { SlaRuleForm } from "@/components/admin/sla/SlaRuleForm";
import type { Service, Category } from "@/types/types";

export const Route = createFileRoute("/admin/sla/")({
  component: SlaManagementPage,
});

const ORG_ID = 1;

// ---------------------------------------------------------------------------
// Helpers de filtragem
// ---------------------------------------------------------------------------

function flattenCategories(categories: Category[]): Category[] {
  const result: Category[] = [];
  function walk(cats: Category[]) {
    for (const c of cats) {
      result.push(c);
      if (c.children?.length) walk(c.children);
    }
  }
  walk(categories);
  return result;
}

function resolveScopeName(rule: SLARule, services: Service[]): string {
  if (rule.serviceID === null) return "Organization-wide";
  const service = services.find((s) => s.id === rule.serviceID);
  const serviceName = service?.name ?? `Service #${rule.serviceID}`;
  if (rule.categoryID === null) return serviceName;
  const allCats = service ? flattenCategories(service.children ?? []) : [];
  const cat = allCats.find((c) => c.id === rule.categoryID);
  return `${serviceName} › ${cat?.name ?? `Category #${rule.categoryID}`}`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SlaManagementPage() {
  const [formOpen, setFormOpen]       = useState(false);
  const [editingRule, setEditingRule] = useState<SLARule | null>(null);

  // Filtros
  const [search,   setSearch]   = useState("");
  const [level,    setLevel]    = useState<"all" | "organization" | "service" | "category">("all");
  const [priority, setPriority] = useState<"all" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("all");
  const [statusF,  setStatusF]  = useState<"all" | "active" | "inactive">("all");

  const rulesQuery = useQuery({
    queryKey: ["sla", "rules", ORG_ID],
    queryFn: () => getSLARules(ORG_ID),
  });

  const servicesQuery = useQuery({
    queryKey: ["organizationServices"],
    queryFn: ServicesCatalog,
  });

  const services = servicesQuery.data ?? [];
  const allRules = rulesQuery.data ?? [];

  // Filtragem em memória
  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allRules.filter((rule) => {
      // Search — sobre scope name
      if (q) {
        const scopeName = resolveScopeName(rule, services).toLowerCase();
        if (!scopeName.includes(q)) return false;
      }

      // Level
      if (level !== "all") {
        const ruleLevel = getSLARuleLevel(rule).toLowerCase();
        if (ruleLevel !== level) return false;
      }

      // Priority
      if (priority !== "all" && rule.priority !== priority) return false;

      // Status
      if (statusF === "active"   && !rule.isActive) return false;
      if (statusF === "inactive" &&  rule.isActive) return false;

      return true;
    });
  }, [allRules, services, search, level, priority, statusF]);

  const hasActiveFilters = search || level !== "all" || priority !== "all" || statusF !== "all";

  const clearFilters = () => {
    setSearch("");
    setLevel("all");
    setPriority("all");
    setStatusF("all");
  };

  const handleEdit = (rule: SLARule) => {
    setEditingRule(rule);
    setFormOpen(true);
  };

  const handleClose = () => {
    setFormOpen(false);
    setEditingRule(null);
  };

  if (rulesQuery.isLoading || servicesQuery.isLoading) {
    return <div className="p-6 text-gray-500">Loading SLA rules…</div>;
  }

  if (rulesQuery.isError) {
    return (
      <div className="p-6 text-red-600">
        Failed to load SLA rules. Please try again later.
      </div>
    );
  }

  const selectClass =
    "h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400";

  return (
    <div className="flex flex-col gap-6 p-6 w-full h-full overflow-auto">

      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">SLA Rules</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Configure Service Level Agreement targets by priority. Rules can be scoped to the
            entire organization, a specific service, or a specific category. The most specific
            matching rule is applied to each ticket.
          </p>
        </div>
        <Button
          className="mt-3 gap-2 bg-orange-600 text-white hover:bg-orange-700 shrink-0 sm:mt-0"
          onClick={() => { setEditingRule(null); setFormOpen(true); }}
        >
          <Plus className="h-4 w-4" />
          Add SLA Rule
        </Button>
      </div>

      {/* Nota informativa */}
      <div className="rounded-xl border border-blue-100 bg-blue-50 px-5 py-4 text-sm text-blue-800">
        <span className="font-semibold">Resolution hierarchy:</span> When a ticket matches
        multiple rules, the most specific one is applied —{" "}
        <span className="font-medium">Category</span> overrides{" "}
        <span className="font-medium">Service</span>, which overrides{" "}
        <span className="font-medium">Organization</span>. Organization-level rules act as
        fallback defaults.
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">

          {/* Search */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              className="pl-9 h-9 text-sm"
              placeholder="Search by service or category name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Level filter */}
          <select
            className={selectClass}
            value={level}
            onChange={(e) => setLevel(e.target.value as typeof level)}
          >
            <option value="all">All levels</option>
            <option value="organization">Organization</option>
            <option value="service">Service</option>
            <option value="category">Category</option>
          </select>

          {/* Priority filter */}
          <select
            className={selectClass}
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
          >
            <option value="all">All priorities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>

          {/* Status filter */}
          <select
            className={selectClass}
            value={statusF}
            onChange={(e) => setStatusF(e.target.value as typeof statusF)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>

          {/* Clear filters */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="shrink-0 text-gray-500 hover:text-gray-800 gap-1.5"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>

        {/* Results count */}
        <p className="text-xs text-gray-400">
          Showing {filteredRules.length} of {allRules.length} rules
          {hasActiveFilters && " (filtered)"}
        </p>
      </div>

      {/* Tabela */}
      <SlaRulesTable
        orgId={ORG_ID}
        rules={filteredRules}
        services={services}
        onEdit={handleEdit}
      />

      {/* Formulário */}
      <SlaRuleForm
        orgId={ORG_ID}
        isOpen={formOpen}
        onClose={handleClose}
        editingRule={editingRule}
      />
    </div>
  );
}