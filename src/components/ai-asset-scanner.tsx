"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, ScanLine, Upload, X } from "lucide-react";
import type { AiAssetExtraction } from "@/lib/ai/types";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const acceptedTypes = ["image/png", "image/jpeg", "image/webp"];

/**
 * Capture or upload a photo of an item, label or receipt and read the fields back
 * from the API. Nothing is saved here: the extraction is handed to the parent so
 * the user can review every value before saving the record.
 */
export function AiAssetScanner({
  onExtracted,
}: {
  onExtracted: (extraction: AiAssetExtraction) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);

  async function scan(file: File | undefined) {
    setError("");
    if (!file) return;

    if (!acceptedTypes.includes(file.type)) {
      setError("Upload a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("That image is too large. Upload a photo under 4 MB.");
      return;
    }

    let imageDataUrl: string;
    try {
      imageDataUrl = await readAsDataUrl(file);
    } catch {
      setError("That file could not be read. Try choosing it again.");
      return;
    }
    setPreview(imageDataUrl);
    setBusy(true);

    try {
      const response = await fetch("/api/ai/extract-asset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error ?? "I could not read that image.");
        setPreview(null);
        return;
      }

      onExtracted(data.extraction as AiAssetExtraction);
    } catch {
      setError("The scan failed. Check your connection and try again.");
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/10 to-transparent p-5">
      <div className="flex items-start gap-3">
        <ScanLine className="mt-0.5 shrink-0 text-blue-300" size={20} />
        <div className="min-w-0">
          <h2 className="font-semibold">Scan a photo or receipt</h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-400">
            Upload a picture of the item, its label or the purchase receipt and I&apos;ll
            pre-fill the form below. Review every value before saving.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold hover:bg-blue-400 disabled:opacity-60"
        >
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Camera size={16} />}
          {busy ? "Reading image…" : "Choose image"}
        </button>

        {preview && !busy && (
          <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-slate-400">
            {/* eslint-disable-next-line @next/next/no-img-element -- in-memory data URL preview */}
            <img
              src={preview}
              alt=""
              className="size-6 rounded object-cover"
              aria-hidden
            />
            Photo selected
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="text-slate-500 hover:text-white"
              aria-label="Remove selected photo"
            >
              <X size={13} />
            </button>
          </span>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/[.05]">
          <Upload size={15} />
          From file
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            capture="environment"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              void scan(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
      </div>

      {busy && (
        <p className="mt-3 text-xs text-slate-400">
          Reading the image. This can take a few seconds.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
        >
          {error}
        </p>
      )}
    </section>
  );
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the selected file."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}
