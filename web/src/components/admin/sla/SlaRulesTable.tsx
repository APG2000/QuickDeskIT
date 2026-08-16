import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, PowerOff, Power, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import GenericModal from "@/components/genericModal";
import {
  deactivateSLARule,
  reactivateSLARule,
  deleteSLARule,
  getSLARuleLevel,
  type SLARule,
} from "@/Services/SlaService";
import type { Service, Category } from "@/types/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PRIORITY_BADGE: Record<string, string> = {
  LOW:      "bg-green-100 text-green-700",
  MEDIUM:   "bg-blue-100 text-blue-700",
  HIGH:     "bg-orange-100 text-orange-700",
  CRITICAL: "bg-red-100 text-red-700",
};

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
  if (rule.serviceID === null) return "Org-wide";

  const service = services.find((s) => s.id === rule.serviceID);
  const serviceName = service?.name ?? `Service #${rule.serviceID}`;

  if (rule.categoryID === null) return serviceName;

  const allCategories = service ? flattenCategories(service.children ?? []) : [];
  const category = allCategories.find((c) => c.id === rule.categoryID);
  const categoryName = category?.name ?? `Category #${rule.categoryID}`;

  return `${serviceName} › ${categoryName}`;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SlaRulesTableProps {
  orgId: number;
  rules: SLARule[];
  services: Service[];
  onEdit: (rule: SLARule) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SlaRulesTable({ orgId, rules, services, onEdit }: SlaRulesTableProps) {
  const queryClient = useQueryClient();

  const [deactivateTarget, setDeactivateTarget]   = useState<SLARule | null>(null);
  const [reactivateTarget, setReactivateTarget]   = useState<SLARule | null>(null);
  const [deleteTarget, setDeleteTarget]           = useState<SLARule | null>(null);

  // --- Mutations ---
  const deactivateMutation = useMutation({
    mutationFn: (ruleId: number) => deactivateSLARule(orgId, ruleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sla", "rules", orgId] });
      setDeactivateTarget(null);
      toast.success("SLA rule deactivated.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
    },
    onError: () => {
      toast.error("Failed to deactivate SLA rule. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (ruleId: number) => reactivateSLARule(orgId, ruleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sla", "rules", orgId] });
      setReactivateTarget(null);
      toast.success("SLA rule reactivated.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
    },
    onError: (error: any) => {
      const detail =
        error?.message?.match(/"detail":"([^"]+)"/)?.[1] ??
        "Failed to reactivate SLA rule. Please try again.";
      toast.error(detail, {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
      setReactivateTarget(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (ruleId: number) => deleteSLARule(orgId, ruleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sla", "rules", orgId] });
      setDeleteTarget(null);
      toast.success("SLA rule deleted.", {
        style: { backgroundColor: "green", color: "white", fontSize: "16px" },
      });
    },
    onError: () => {
      toast.error("Failed to delete SLA rule. Please try again.", {
        style: { backgroundColor: "red", color: "white", fontSize: "16px" },
      });
    },
  });

  if (rules.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-400 shadow-sm">
        No SLA rules configured yet. Click "Add SLA Rule" to get started.
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
              <th className="px-6 py-4 text-left font-medium">Level</th>
              <th className="px-4 py-4 text-left font-medium">Scope</th>
              <th className="px-4 py-4 text-left font-medium">Priority</th>
              <th className="px-4 py-4 text-left font-medium">First Response</th>
              <th className="px-4 py-4 text-left font-medium">Resolution</th>
              <th className="px-4 py-4 text-left font-medium">Status</th>
              <th className="px-4 py-4 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr
                key={rule.id}
                className={`border-b border-gray-50 transition hover:bg-gray-50 ${
                  !rule.isActive ? "opacity-50" : ""
                }`}
              >
                <td className="px-6 py-3 font-medium text-gray-800">
                  {getSLARuleLevel(rule)}
                </td>
                <td className="px-4 py-3 text-gray-600 max-w-[220px] truncate" title={resolveScopeName(rule, services)}>
                  {resolveScopeName(rule, services)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      PRIORITY_BADGE[rule.priority] ?? "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {rule.priority}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-600">{rule.firstResponseHours}h</td>
                <td className="px-4 py-3 text-gray-600">{rule.resolutionHours}h</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      rule.isActive
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {rule.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(rule)}
                      title="Edit rule"
                      className="h-7 w-7 p-0 text-gray-500 hover:text-blue-600"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {rule.isActive ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeactivateTarget(rule)}
                        title="Deactivate rule"
                        className="h-7 w-7 p-0 text-gray-500 hover:text-orange-600"
                      >
                        <PowerOff className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReactivateTarget(rule)}
                        title="Reactivate rule"
                        className="h-7 w-7 p-0 text-gray-500 hover:text-green-600"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(rule)}
                      title="Delete rule"
                      className="h-7 w-7 p-0 text-gray-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Deactivate confirmation modal */}
      <GenericModal
        isOpen={deactivateTarget !== null}
        onClose={() => setDeactivateTarget(null)}
        title="Deactivate SLA Rule"
        description={
          deactivateTarget
            ? `Deactivate the ${deactivateTarget.priority} rule for "${resolveScopeName(deactivateTarget, services)}"? It will no longer apply to tickets but will be kept for audit purposes.`
            : undefined
        }
        footer={
          <div className="flex flex-row justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setDeactivateTarget(null)}
              disabled={deactivateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              className="bg-orange-600 text-white hover:bg-orange-700"
              onClick={() =>
                deactivateTarget && deactivateMutation.mutate(deactivateTarget.id)
              }
              disabled={deactivateMutation.isPending}
            >
              {deactivateMutation.isPending ? "Deactivating..." : "Deactivate"}
            </Button>
          </div>
        }
      />

      {/* Reactivate confirmation modal */}
      <GenericModal
        isOpen={reactivateTarget !== null}
        onClose={() => setReactivateTarget(null)}
        title="Reactivate SLA Rule"
        description={
          reactivateTarget
            ? `Reactivate the ${reactivateTarget.priority} rule for "${resolveScopeName(reactivateTarget, services)}"? It will be applied to tickets again. This will fail if another active rule already exists for the same scope and priority.`
            : undefined
        }
        footer={
          <div className="flex flex-row justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setReactivateTarget(null)}
              disabled={reactivateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              className="bg-green-600 text-white hover:bg-green-700"
              onClick={() =>
                reactivateTarget && reactivateMutation.mutate(reactivateTarget.id)
              }
              disabled={reactivateMutation.isPending}
            >
              {reactivateMutation.isPending ? "Reactivating..." : "Reactivate"}
            </Button>
          </div>
        }
      />

      {/* Delete confirmation modal */}
      <GenericModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete SLA Rule"
        description={
          deleteTarget
            ? `Permanently delete the ${deleteTarget.priority} rule for "${resolveScopeName(deleteTarget, services)}"? This action cannot be undone.`
            : undefined
        }
        footer={
          <div className="flex flex-row justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() =>
                deleteTarget && deleteMutation.mutate(deleteTarget.id)
              }
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </div>
        }
      />
    </>
  );
}