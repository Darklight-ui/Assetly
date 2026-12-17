"use client";

import { useMemo, useState } from "react";
import { Download, Printer, QrCode, Search } from "lucide-react";

type AssetOption = { id: string; name: string; assetTag: string };

type LabelResult = {
  url: string;
  qrDataUrl: string;
  asset: { name: string; assetTag: string };
};

export function QrLabelGenerator({
  assets,
  initialAssetId,
}: {
  assets: AssetOption[];
  initialAssetId: string;
}) {
  const [filter, setFilter] = useState("");
  const [assetId, setAssetId] = useState(initialAssetId);
  const [result, setResult] = useState<LabelResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter(
      (asset) =>
        asset.name.toLowerCase().includes(q) || asset.assetTag.toLowerCase().includes(q),
    );
  }, [assets, filter]);

  async function generate() {
    if (!assetId) {
      setError("Choose an asset first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/labels/${assetId}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not generate the QR label.");
        return;
      }
      setResult(data as LabelResult);
    } catch {
      setError("The label request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const selected = assets.find((asset) => asset.id === assetId) ?? null;

  return (
    <section className="mt-7 grid gap-5 md:grid-cols-[1fr_.8fr]">
      <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
        <label className="block text-sm text-slate-300">
          Find an asset
          <span className="relative mt-2 flex items-center">
            <Search size={15} className="absolute left-3.5 text-slate-500" />
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter by name or asset tag"
              className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-400"
            />
          </span>
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Choose an asset
          <select
            value={assetId}
            onChange={(event) => {
              setAssetId(event.target.value);
              setResult(null);
            }}
            size={Math.min(10, Math.max(3, filtered.length))}
            className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none focus:border-blue-400"
          >
            {filtered.length === 0 ? (
              <option value="">No assets match that filter</option>
            ) : (
              filtered.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.assetTag} — {asset.name}
                </option>
              ))
            )}
          </select>
        </label>

        <p className="mt-2 text-xs text-slate-500">
          {assets.length} asset{assets.length === 1 ? "" : "s"} in this workspace
          {filtered.length !== assets.length ? ` · ${filtered.length} match this filter` : ""}
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={generate}
          disabled={busy || !assetId}
          className="mt-5 w-full rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "Generating…" : "Generate QR label"}
        </button>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          This MVP generates one label at a time. PDF label sheets, bulk print
          layouts and NFC writing are planned follow-up features.
        </p>
      </div>

      <div className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5">
        <h2 className="font-semibold">Label preview</h2>
        {!result ? (
          <div className="grid min-h-64 place-items-center text-center">
            <div>
              <QrCode className="mx-auto text-slate-600" size={42} />
              <p className="mt-3 text-sm text-slate-500">
                {selected
                  ? `Ready to generate a label for ${selected.name}.`
                  : "Your QR label will appear here."}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl bg-white p-6 text-center text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.qrDataUrl} alt="Asset QR code" className="mx-auto size-48" />
            <p className="mt-4 font-semibold">{result.asset.name}</p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {result.asset.assetTag}
            </p>
            <a
              href={result.qrDataUrl}
              download={`${result.asset.assetTag}-qr.png`}
              className="mt-5 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
            >
              <Download className="mr-2" size={15} />
              Download PNG
            </a>
            <p className="mt-3 break-all text-[10px] text-slate-500">{result.url}</p>
          </div>
        )}
        {result && (
          <button
            type="button"
            onClick={() => window.print()}
            className="mt-4 w-full rounded-xl border border-white/10 px-4 py-3 text-sm"
          >
            <Printer className="mr-2 inline" size={15} />
            Print this page
          </button>
        )}
      </div>
    </section>
  );
}
