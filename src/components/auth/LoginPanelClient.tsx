"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldCheck, ChefHat, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/ToastProvider";

export function LoginPanelClient({
  redirectPath,
  portalRole = "any",
}: {
  redirectPath?: string;
  portalRole?: "admin" | "staff" | "any";
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }

      if (portalRole === "admin" && data.user.role !== "admin") {
        setError("This portal is restricted to Admin accounts.");
        setLoading(false);
        return;
      }

      toast(`Welcome back, ${data.user.name}`, "success");
      const target =
        redirectPath &&
        (data.user.role === "admin" || !redirectPath.startsWith("/admin"))
          ? redirectPath
          : data.user.role === "admin"
            ? "/admin"
            : "/staff";
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error. Verify the server is running.");
      setLoading(false);
    }
  }

  function fillDemo(role: "admin" | "staff") {
    if (role === "admin") {
      setEmail("admin@hotel.local");
      setPassword("admin123");
    } else {
      setEmail("staff@hotel.local");
      setPassword("staff123");
    }
  }

  return (
    <Card className="border-[#D4DDD8] shadow-lg shadow-slate-900/5 animate-fade-up">
      <CardContent className="p-6 sm:p-7">
        <div className="mb-5">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            {portalRole === "admin"
              ? "Admin Sign In"
              : portalRole === "staff"
                ? "Kitchen Staff Sign In"
                : "Team Sign In"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {portalRole === "admin"
              ? "Sign in with your administrator credentials"
              : portalRole === "staff"
                ? "Sign in to access the live kitchen order display"
                : "Enter your Admin or Kitchen Staff credentials to continue"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 animate-fade-in">
              {error}
            </div>
          )}

          <Input
            label="Work Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              portalRole === "staff" ? "staff@hotel.local" : "admin@hotel.local"
            }
            leftIcon={<Mail className="h-4 w-4" />}
            required
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />

          <Button type="submit" size="lg" loading={loading} className="mt-1">
            <span>Sign In to Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-6 border-t border-[#E9EEEC] pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Quick-Fill Credentials
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {portalRole !== "staff" && (
              <button
                type="button"
                onClick={() => fillDemo("admin")}
                className="flex items-center gap-2.5 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] px-3 py-2.5 text-left transition-all hover:border-[#065F46]/40 hover:bg-emerald-50/50 cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#065F46]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">Admin</p>
                  <p className="truncate text-[10px] text-slate-500">
                    admin@hotel.local
                  </p>
                </div>
              </button>
            )}

            {portalRole !== "admin" && (
              <button
                type="button"
                onClick={() => fillDemo("staff")}
                className="flex items-center gap-2.5 rounded-xl border border-[#DBE3DF] bg-[#F4F6F5] px-3 py-2.5 text-left transition-all hover:border-sky-600/40 hover:bg-sky-50/50 cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-800">
                  <ChefHat className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">Staff</p>
                  <p className="truncate text-[10px] text-slate-500">
                    staff@hotel.local
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
