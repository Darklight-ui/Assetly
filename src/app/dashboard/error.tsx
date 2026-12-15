"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-red-400/20 bg-[#0d121d] p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-400/10 text-red-300">
        <AlertTriangle size={22} />
      </span>
      <h1 className="mt-4 text-xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        This screen hit an unexpected error. Your data was not changed. Try again,
        or head back to the dashboard.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-[11px] text-slate-600">
          Reference: {error.digest}
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold hover:bg-blue-400"
      >
        <RotateCcw size={15} />
        Try again
      </button>
    </section>
  );
}
