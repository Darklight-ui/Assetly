"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Suspense, useState } from "react";
import { InstallAppButton } from "@/components/install-app-button";

export default function Login() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("callbackUrl"));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError("Email or password is incorrect.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in. Check your connection and try again.");
    } finally {
      // Always release the button, even when the request rejects offline.
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d121d] p-8 shadow-2xl"
      >
        <Link href="/" className="text-lg font-semibold">
          assetly<span className="text-blue-400">.</span>
        </Link>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in to manage your organization&apos;s assets.
        </p>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
          >
            {error}
          </p>
        )}
        <label className="mt-6 block text-sm text-slate-300">
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-blue-400"
          />
        </label>
        <label className="mt-4 block text-sm text-slate-300">
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none focus:border-blue-400"
          />
        </label>
        <button
          disabled={busy}
          className="mt-6 w-full rounded-xl bg-blue-500 px-4 py-3 font-semibold disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="mt-6 text-center text-sm text-slate-400">
          New here?{" "}
          <Link href="/register" className="text-blue-300 hover:text-blue-200">
            Create an account
          </Link>
        </p>
        <div className="mt-5 flex justify-center">
          <InstallAppButton />
        </div>
      </form>
    </main>
  );
}

/** Only allow same-origin dashboard paths to be used as a post-login redirect. */
function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/dashboard")) return "/dashboard";
  if (value.startsWith("//") || value.includes("\\")) return "/dashboard";
  return value;
}
