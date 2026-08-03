// Simple password gate. Posts to /api/login which sets a signed session cookie;
// the proxy (src/proxy.ts) redirects unauthenticated requests here.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/Input";
import { MaterialIcon } from "@/components/ui/MaterialIcon";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Login failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Logo />
        </div>
        <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-8">
          <h1 className="text-2xl font-semibold text-dark-neutral text-center">
            Sign In
          </h1>
          <p className="mt-2 text-sm text-muted-neutral text-center">
            Enter the workspace password to access the Plan Document Analyzer.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-muted-neutral mb-1"
              >
                Password
              </label>
              <TextInput
                id="password"
                type="password"
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
              />
            </div>
            {error && (
              <div
                className="rounded-md border-l-4 border-orange-dark bg-orange-lightest/20 px-3 py-2 text-xs text-orange-dark"
                role="alert"
              >
                {error}
              </div>
            )}
            <Button
              variant="primary"
              type="submit"
              disabled={submitting}
              className="w-full"
            >
              <MaterialIcon name="login" size={18} />
              {submitting ? "Signing in…" : "Sign In"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
