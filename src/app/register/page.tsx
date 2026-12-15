"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

const fields = [
  {
    name: "name",
    label: "Your full name",
    type: "text",
    placeholder: "John Doe",
    autoComplete: "name",
  },
  {
    name: "organizationName",
    label: "Organization name",
    type: "text",
    placeholder: "Acme Nigeria Ltd",
    autoComplete: "organization",
  },
  {
    name: "email",
    label: "Work email",
    type: "email",
    placeholder: "you@company.com",
    autoComplete: "email",
  },
  {
    name: "password",
    label: "Password (10+ characters)",
    type: "password",
    placeholder: "Use a strong password",
    autoComplete: "new-password",
  },
] as const;

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    organizationName: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  function change(event: React.ChangeEvent<HTMLInputElement>) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Registration failed.");
        return;
      }
      const login = await signIn("credentials", {
        email: form.email,
        password: form.password,
        redirect: false,
      });
      if (login?.error) {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("The request failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d121d] p-8 shadow-2xl"
      >
        <Link href="/" className="text-lg font-semibold">
          assetly<span className="text-blue-400">.</span>
        </Link>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">
          Create your workspace
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Start keeping your inventory accountable.
        </p>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
          >
            {error}
          </p>
        )}
        {fields.map((field) => (
          <label key={field.name} className="mt-4 block text-sm text-slate-300">
            {field.label}
            <input
              required
              minLength={field.name === "password" ? 10 : undefined}
              type={field.type}
              name={field.name}
              value={form[field.name]}
              onChange={change}
              placeholder={field.placeholder}
              autoComplete={field.autoComplete}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 outline-none placeholder:text-slate-600 focus:border-blue-400"
            />
          </label>
        ))}
        <button
          disabled={busy}
          className="mt-6 w-full rounded-xl bg-blue-500 px-4 py-3 font-semibold disabled:opacity-60"
        >
          {busy ? "Creating workspace…" : "Create free workspace"}
        </button>
        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="text-blue-300">
            Sign in
          </Link>
        </p>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          Email verification and password reset workflows must be configured before
          production launch.
        </p>
      </form>
    </main>
  );
}
