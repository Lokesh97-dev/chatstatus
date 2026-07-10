"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
      className="font-mono text-[10px] uppercase tracking-wider text-white/40 hover:text-white/80"
    >
      Sign out
    </button>
  );
}
