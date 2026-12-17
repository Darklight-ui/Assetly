"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AssetForm, type AssetFormValues } from "@/components/asset-form";
import { AiAssetScanner } from "@/components/ai-asset-scanner";
import type { AiAssetExtraction } from "@/lib/ai/types";

/**
 * Wraps the create-asset form with photo/receipt scanning. The extraction is held
 * in state and passed to the form as a prefill, so nothing is saved until the user
 * reviews and submits through the usual validated endpoint.
 */
export function AssetIntake({
  categories,
  locations,
  currency,
}: {
  categories: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  currency: string;
}) {
  const [prefill, setPrefill] = useState<Partial<AssetFormValues> | null>(null);
  const [extraction, setExtraction] = useState<AiAssetExtraction | null>(null);

  return (
    <div className="mt-7 space-y-6">
      <AiAssetScanner
        onExtracted={(next) => {
          setExtraction(next);
          setPrefill(next.values);
        }}
      />

      {extraction && (
        <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[.06] p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-300" size={19} />
            <div className="min-w-0">
              <p className="font-semibold text-emerald-200">Details added for review</p>
              <p className="mt-1.5 text-sm leading-6 text-slate-300">
                {extraction.summary}
              </p>
              {extraction.warnings.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {extraction.warnings.map((warning) => (
                    <li
                      key={warning}
                      className="flex items-start gap-2 text-xs leading-5 text-amber-200/90"
                    >
                      <AlertTriangle className="mt-0.5 shrink-0" size={13} />
                      {warning}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      <AssetForm
        mode="create"
        categories={categories}
        locations={locations}
        prefill={prefill}
        currency={currency}
      />
    </div>
  );
}
