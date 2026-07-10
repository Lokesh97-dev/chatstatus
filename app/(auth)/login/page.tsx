"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { AuthShell } from "@/components/auth-shell";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.email({ email, password });
    setBusy(false);
    if (error) {
      setError(error.message || "Sign in failed");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your Beacon workspace">
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        ) : null}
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
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white placeholder-white/30 focus:border-phosphor/60 focus:outline-none focus:ring-2 focus:ring-phosphor/10"
        />
        <button
          disabled={busy}
          className="w-full rounded-md bg-phosphor px-3.5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-brand-300 disabled:opacity-60"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-white/45">
        No account?{" "}
        <Link href="/signup" className="font-medium text-phosphor hover:underline">
          Start free
        </Link>
      </p>
    </AuthShell>
  );
}
