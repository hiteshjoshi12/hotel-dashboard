import Link from "next/link";
import { UtensilsCrossed, ArrowLeft } from "lucide-react";
import { LoginPanelClient } from "@/components/auth/LoginPanelClient";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const sp = await searchParams;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F4F6F5] px-4 py-8 text-slate-900">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Portal Home</span>
        </Link>

        <div className="mt-8 mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#065F46] text-white">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              Operations Portal
            </h1>
            <p className="text-xs text-slate-500">
              Sign in with your Admin or Staff account
            </p>
          </div>
        </div>

        <LoginPanelClient redirectPath={sp.redirect} />
      </div>
      <div />
    </div>
  );
}
