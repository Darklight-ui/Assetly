"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, X } from "lucide-react";

export type BulkOption = { id: string; name: string };

export function BulkActionsBar({
  selectedIds,
  onClear,
  onApplied,
  categories,
  locations,
  canDelete,
}: {
  selectedIds: string[];
  onClear: () => void;
  onApplied?: () => void;
  categories: BulkOption[];
  locations: BulkOption[];
  canDelete: boolean;
}) {
  const [condition, setCondition] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [custodianName, setCustodianName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Reset delete confirmation whenever the selection changes.
    setConfirmDelete(false);
    setError("");
  }, [selectedIds.length]);

  if (selectedIds.length === 0) return null;

  async function apply(payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      // The API accepts at most 200 ids per request, so a selection spanning
      // several pages is applied in batches.
      for (let index = 0; index < selectedIds.length; index += 200) {
        const response = await fetch("/api/assets/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assetIds: selectedIds.slice(index, index + 200),
            ...payload,
          }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          setError(data.error ?? "The bulk action failed.");
          return;
        }
      }
      onClear();
      onApplied?.();
      router.refresh();
    } catch {
      setError("The bulk action failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  function applyFields() {
    const payload: Record<string, unknown> = {};
    if (condition) payload.condition = condition;
    if (categoryId) payload.categoryId = categoryId;
    if (locationId) payload.locationId = locationId;
    if (custodianName.trim()) payload.custodianName = custodianName.trim();
    if (Object.keys(payload).length === 0) {
      setError("Choose at least one change to apply.");
      return;
    }
    void apply(payload);
  }

  return (
    <div className="sticky top-3 z-20 mt-5 rounded-2xl border border-blue-400/30 bg-[#0b1526] p-4 shadow-2xl">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-blue-200">
          {selectedIds.length} selected
        </p>
        <button
          type="button"
          onClick={onClear}
          disabled={busy}
          className="text-slate-400 hover:text-white"
          aria-label="Clear selection"
        >
          <X size={16} />
        </button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <select
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
        >
          <option value="">Set condition…</option>
          {["GOOD", "DAMAGED", "UNDER_REPAIR", "MISSING", "DISPOSED"].map((value) => (
            <option key={value} value={value}>
              {value.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <select
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
        >
          <option value="">Set category…</option>
          {categories.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <select
          value={locationId}
          onChange={(event) => setLocationId(event.target.value)}
          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
        >
          <option value="">Set location…</option>
          {locations.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <input
          value={custodianName}
          onChange={(event) => setCustodianName(event.target.value)}
          placeholder="Set custodian…"
          maxLength={120}
          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm"
        />
      </div>

      {error && <p className="mt-3 text-xs text-red-300">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {canDelete &&
          (confirmDelete ? (
            <>
              <span className="mr-auto text-xs text-amber-300">
                Permanently delete {selectedIds.length} asset
                {selectedIds.length === 1 ? "" : "s"}?
              </span>
              <button
                type="button"
                onClick={() => apply({ delete: true })}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
                className="text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/25 px-3 py-2 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-60"
            >
              <Trash2 size={14} />
              Delete
            </button>
          ))}
        <button
          type="button"
          onClick={applyFields}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-3 py-2 text-xs font-semibold disabled:opacity-60"
        >
          {busy ? <Loader2 className="animate-spin" size={14} /> : null}
          {busy ? "Applying…" : "Apply to selected"}
        </button>
      </div>
    </div>
  );
}
