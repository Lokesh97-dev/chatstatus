"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/components/auth-shell";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await authClient.signUp.email({ name, email, password });
    setBusy(false);
    if (error) {
      setError(error.message || "Sign up failed");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free plan, no credit card — live in 2 minutes"
    >
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        ) : null}
        <input
          required
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-md border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white placeholder-white/30 focus:border-phosphor/60 focus:outline-none focus:ring-2 focus:ring-phosphor/10"
        />
        <input
          type="email"
          required
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white placeholder-white/30 focus:border-phosphor/60 focus:outline-none focus:ring-2 focus:ring-phosphor/10"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Password (8+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white placeholder-white/30 focus:border-phosphor/60 focus:outline-none focus:ring-2 focus:ring-phosphor/10"
        />
        <button
          disabled={busy}
          className="w-full rounded-md bg-phosphor px-3.5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-brand-300 disabled:opacity-60"
        >
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-white/45">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-phosphor hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
