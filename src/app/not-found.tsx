import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d121d] p-8 text-center shadow-2xl">
        <Compass className="mx-auto text-blue-300" size={34} />
        <p className="mt-5 text-xs uppercase tracking-[.2em] text-slate-500">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          That page doesn&apos;t exist, or you don&apos;t have access to it.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold"
        >
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}
