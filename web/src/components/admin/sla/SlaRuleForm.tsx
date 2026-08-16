import { useEffect, useState, useMemo } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, ChevronRight, Building2, Layers, Tag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import GenericModal from "@/components/genericModal";
import {
  createSLARule,
  updateSLARule,
  type SLARule,
  type SLARuleCreate,
  type SLAPriority,
} from "@/Services/SlaService";
import { ServicesCatalog } from "@/Services/ServicesCatalog";
import { get_categories } from "@/Services/CategoryService";
import type { FullCategoryReponse, Service } from "@/types/types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PRIORITIES: SLAPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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
// Props
// ---------------------------------------------------------------------------

interface SlaRuleFormProps {
  orgId: number;
  isOpen: boolean;
  onClose: () => void;
  editingRule?: SLARule | null;
}

interface FormState {
  priority: SLAPriority;
  /** null = org-level; number = service-level; uses selectedCategory for category-level */
  selectedServiceID: number | null;
  selectedCategoryID: number | null;
  firstResponseHours: string;
  resolutionHours: string;
}

const EMPTY_FORM: FormState = {
  priority: "LOW",
  selectedServiceID: null,
  selectedCategoryID: null,
  firstResponseHours: "",
  resolutionHours: "",
};

function validateForm(form: FormState): string | null {
  const fr = parseFloat(form.firstResponseHours);
  const res = parseFloat(form.resolutionHours);
  if (isNaN(fr) || fr <= 0) return "First response hours must be a positive number.";
  if (isNaN(res) || res <= 0) return "Resolution hours must be a positive number.";
  return null;
}

// ---------------------------------------------------------------------------
// Scope pill — mostra o nível de scope actual
// ---------------------------------------------------------------------------

function ScopePill({
  serviceID,
  categoryID,
  services,
  categories,
}: {
  serviceID: number | null;
  categoryID: number | null;
  services: Service[];
  categories: FullCategoryReponse[];
}) {
  if (categoryID !== null) {
    const cat = flatAll(categories).find((c) => c.id === categoryID);
    const svc = services.find((s) => s.id === serviceID);
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
        <Tag className="h-3 w-3" />
        {svc?.name ?? "?"} › {cat?.name ?? "?"}
      </span>
    );
  }
  if (serviceID !== null) {
    const svc = services.find((s) => s.id === serviceID);
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
        <Layers className="h-3 w-3" />
        {svc?.name ?? "Service #" + serviceID}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
      <Building2 className="h-3 w-3" />
      Organization (fallback)
    </span>
  );
}

// ---------------------------------------------------------------------------
// Category tree — selecção única por clique
// ---------------------------------------------------------------------------

function CategoryTree({
  services,
  categories,
  selectedServiceID,
  selectedCategoryID,
  onSelectOrg,
  onSelectService,
  onSelectCategory,
}: {
  services: Service[];
  categories: FullCategoryReponse[];
  selectedServiceID: number | null;
  selectedCategoryID: number | null;
  onSelectOrg: () => void;
  onSelectService: (serviceID: number) => void;
  onSelectCategory: (categoryID: number, serviceID: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());

  const matchingIds = useMemo<Set<number> | null>(() => {
    if (!search.trim()) return null;
    const t = search.toLowerCase();
    return new Set(
      flatAll(categories)
        .filter((c) => c.name.toLowerCase().includes(t))
        .map((c) => c.id)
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

  const isOrgSelected = selectedServiceID === null && selectedCategoryID === null;

  return (
    <div className="flex flex-col gap-3">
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
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-700"
          >
            Clear
          </button>
        )}
      </div>

      <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white">

        {/* Org-level option */}
        {!isSearching && (
          <button
            type="button"
            onClick={onSelectOrg}
            className={`flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors border-b border-gray-100
              ${isOrgSelected
                ? "bg-orange-50 text-orange-700 font-semibold"
                : "text-gray-600 hover:bg-gray-50"
              }`}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            Organization-wide (fallback)
          </button>
        )}

        {/* Services + categories */}
        {services.map((svc) => {
          const roots = rootsByService.get(svc.id) ?? [];

          // filtrar serviços sem match durante pesquisa
          if (isSearching && matchingIds) {
            const anyMatch = roots.some((r) => hasMatch(r, matchingIds));
            if (!anyMatch) return null;
          }

          const isSvcSelected = selectedServiceID === svc.id && selectedCategoryID === null;
          const isSvcCollapsed = collapsed.has(-svc.id) && !isSearching;

          return (
            <div key={svc.id}>
              {/* Service row */}
              <div className={`flex items-center gap-1 px-2 py-1.5 border-b border-gray-100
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
                    ${isSvcSelected
                      ? "text-blue-700"
                      : "text-gray-800 hover:text-blue-600"
                    }`}
                >
                  {svc.name}
                </button>
                {isSvcSelected && (
                  <span className="text-xs text-blue-500 font-medium pr-1">selected</span>
                )}
              </div>

              {/* Category nodes */}
              {!isSvcCollapsed && roots.map((root) => (
                <CategoryNode
                  key={root.id}
                  node={root}
                  depth={1}
                  selectedCategoryID={selectedCategoryID}
                  collapsed={collapsed}
                  onToggleCollapse={toggleCollapse}
                  onSelect={(catID) => onSelectCategory(catID, root.serviceID)}
                  matchingIds={matchingIds}
                  isSearching={isSearching}
                />
              ))}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-gray-400">
        Click a service to apply the rule to all its tickets. Click a category for a more specific rule.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recursive category node (selecção única)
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
  selectedCategoryID: number | null;
  collapsed: Set<number>;
  onToggleCollapse: (id: number) => void;
  onSelect: (categoryID: number) => void;
  matchingIds: Set<number> | null;
  isSearching: boolean;
}) {
  const children = node.children ?? [];
  const isParent = children.length > 0;
  const isCollapsed = collapsed.has(node.id) && !isSearching;
  const isSelected = selectedCategoryID === node.id;
  const isHighlighted = isSearching && matchingIds?.has(node.id);

  if (isSearching && matchingIds) {
    if (!hasMatch(node, matchingIds)) return null;
  }

  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <div
        className={`flex items-center gap-1.5 py-1.5 px-2 transition-colors rounded mx-1 my-0.5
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
          onClick={() => onSelect(node.id)}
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
// Main component
// ---------------------------------------------------------------------------

export function SlaRuleForm({
  orgId,
  isOpen,
  onClose,
  editingRule,
}: SlaRuleFormProps) {
  const queryClient = useQueryClient();
  const isEditing = editingRule != null;

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Dados — reutiliza cache existente
  const { data: services = [] } = useQuery({
    queryKey: ["organizationServices"],
    queryFn: ServicesCatalog,
    enabled: isOpen,
  });

  const { data: categories = [], isLoading: catsLoading } = useQuery<FullCategoryReponse[]>({
    queryKey: ["categories"],
    queryFn: () => get_categories() as Promise<FullCategoryReponse[]>,
    staleTime: 5 * 60 * 1000,
    enabled: isOpen,
  });

  // Inicializar formulário
  useEffect(() => {
    if (!isOpen) return;
    if (editingRule) {
      setForm({
        priority: editingRule.priority,
        selectedServiceID: editingRule.serviceID ?? null,
        selectedCategoryID: editingRule.categoryID ?? null,
        firstResponseHours: editingRule.firstResponseHours.toString(),
        resolutionHours: editingRule.resolutionHours.toString(),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setFormError(null);
  }, [editingRule, isOpen]);

  // Handlers de selecção
  const handleSelectOrg = () => {
    setForm((p) => ({ ...p, selectedServiceID: null, selectedCategoryID: null }));
    setFormError(null);
  };

  const handleSelectService = (serviceID: number) => {
    setForm((p) => ({ ...p, selectedServiceID: serviceID, selectedCategoryID: null }));
    setFormError(null);
  };

  const handleSelectCategory = (categoryID: number, serviceID: number) => {
    setForm((p) => ({ ...p, selectedCategoryID: categoryID, selectedServiceID: serviceID }));
    setFormError(null);
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: SLARuleCreate) => createSLARule(orgId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sla", "rules", orgId] });
      toast.success("SLA rule created successfully.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
      onClose();
    },
    onError: (error: any) => {
      const detail =
        error?.message?.match(/"detail":"([^"]+)"/)?.[1] ??
        "Failed to create SLA rule. Please try again.";
      toast.error(detail, {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateSLARule(orgId, editingRule!.id, {
        priority: form.priority !== editingRule?.priority ? form.priority : undefined,
        firstResponseHours: parseFloat(form.firstResponseHours),
        resolutionHours: parseFloat(form.resolutionHours),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sla", "rules", orgId] });
      toast.success("SLA rule updated successfully.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
      onClose();
    },
    onError: () => {
      toast.error("Failed to update SLA rule. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = () => {
    const error = validateForm(form);
    if (error) { setFormError(error); return; }

    if (isEditing) {
      updateMutation.mutate();
    } else {
      createMutation.mutate({
        organizationID: orgId,
        serviceID: form.selectedServiceID,
        categoryID: form.selectedCategoryID,
        priority: form.priority,
        firstResponseHours: parseFloat(form.firstResponseHours),
        resolutionHours: parseFloat(form.resolutionHours),
      });
    }
  };

  const selectClass =
    "h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <GenericModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit SLA Rule" : "Add SLA Rule"}
      description={
        isEditing
          ? "Update the time targets. Priority and scope cannot be changed."
          : "Select the scope and define SLA targets. The most specific rule applies to each ticket."
      }
      footer={
        <div className="flex flex-row justify-end gap-3">
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="bg-orange-600 text-white hover:bg-orange-700"
            onClick={handleSubmit}
            disabled={isPending || catsLoading}
          >
            {isPending
              ? isEditing ? "Saving..." : "Creating..."
              : isEditing ? "Save Changes" : "Create Rule"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">

        {/* Scope actual */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-gray-700">Scope</label>
          <div>
            <ScopePill
              serviceID={form.selectedServiceID}
              categoryID={form.selectedCategoryID}
              services={services}
              categories={categories}
            />
          </div>
        </div>

        {/* Selector de scope — só em criação */}
        {!isEditing && (
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">
              Select scope
            </label>
            {catsLoading ? (
              <div className="text-sm text-gray-400 py-4 text-center">Loading…</div>
            ) : (
              <CategoryTree
                services={services}
                categories={categories}
                selectedServiceID={form.selectedServiceID}
                selectedCategoryID={form.selectedCategoryID}
                onSelectOrg={handleSelectOrg}
                onSelectService={handleSelectService}
                onSelectCategory={handleSelectCategory}
              />
            )}
          </div>
        )}

        {/* Priority */}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-gray-700">Priority</label>
          <select
            className={selectClass}
            value={form.priority}
            onChange={(e) => {
              setForm((p) => ({ ...p, priority: e.target.value as SLAPriority }));
              setFormError(null);
            }}
            >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        {/* Nota informativa sobre prioridade vs defaultTicketPriority */}
        <div className="rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <span className="font-semibold">Note:</span> This priority refers to the ticket priority at the time
          of SLA evaluation — not the category's default ticket priority. A ticket created in a category
          with default priority LOW will use the LOW SLA rule. If an admin later changes that ticket's
          priority to MEDIUM, the MEDIUM SLA rule will apply instead.
        </div>

        {/* Targets lado a lado */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">
              First Response <span className="font-normal text-gray-400">(hours)</span>
            </label>
            <Input
              type="number"
              min={0.1}
              step={0.5}
              placeholder="e.g. 4"
              value={form.firstResponseHours}
              onChange={(e) => {
                setForm((p) => ({ ...p, firstResponseHours: e.target.value }));
                setFormError(null);
              }}
              className="h-9"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">
              Resolution <span className="font-normal text-gray-400">(hours)</span>
            </label>
            <Input
              type="number"
              min={0.1}
              step={0.5}
              placeholder="e.g. 24"
              value={form.resolutionHours}
              onChange={(e) => {
                setForm((p) => ({ ...p, resolutionHours: e.target.value }));
                setFormError(null);
              }}
              className="h-9"
            />
          </div>
        </div>

        {/* Erro */}
        {formError && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 border border-red-200">
            {formError}
          </div>
        )}
      </div>
    </GenericModal>
  );
}