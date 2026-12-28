"use client";

import React, { useState } from "react";
import {
  Save,
  UserPlus,
  Instagram,
  MapPin,
  Percent,
  Coins,
  Building2,
  ShieldCheck,
  ChefHat,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/format";
import type { SettingsDTO, UserDTO } from "@/types";

const CURRENCY_PRESETS = [
  { code: "INR", symbol: "₹", label: "INR (₹)" },
  { code: "USD", symbol: "$", label: "USD ($)" },
  { code: "EUR", symbol: "€", label: "EUR (€)" },
  { code: "GBP", symbol: "£", label: "GBP (£)" },
  { code: "AED", symbol: "د.إ", label: "AED (د.إ)" },
];

export function AdminSettingsClient({
  initialSettings,
  initialUsers,
}: {
  initialSettings: SettingsDTO;
  initialUsers: UserDTO[];
}) {
  const { toast } = useToast();

  const [hotelName, setHotelName] = useState(initialSettings.hotelName);
  const [tagline, setTagline] = useState(initialSettings.tagline);
  const [currencyCode, setCurrencyCode] = useState(
    initialSettings.currencyCode
  );
  const [currencySymbol, setCurrencySymbol] = useState(
    initialSettings.currencySymbol
  );
  const [reviewDiscountPercent, setReviewDiscountPercent] = useState(
    String(initialSettings.reviewDiscountPercent)
  );
  const [instagramUrl, setInstagramUrl] = useState(
    initialSettings.instagramUrl
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    initialSettings.googleReviewUrl
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [users, setUsers] = useState<UserDTO[]>(initialUsers);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"staff" | "admin">("staff");
  const [creatingUser, setCreatingUser] = useState(false);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelName,
          tagline,
          currencyCode,
          currencySymbol,
          reviewDiscountPercent: Number(reviewDiscountPercent),
          instagramUrl,
          googleReviewUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to update settings.", "error");
        return;
      }
      toast("Hotel settings and currency updated.", "success");
    } catch {
      toast("Network error.", "error");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to create team account.", "error");
        return;
      }
      setUsers((prev) => [...prev, data.user]);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setUserModalOpen(false);
      toast(`${data.user.name} added as ${data.user.role}.`, "success");
    } catch {
      toast("Network error.", "error");
    } finally {
      setCreatingUser(false);
    }
  }

  async function toggleUserActive(u: UserDTO) {
    try {
      const res = await fetch(`/api/users/${u._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !u.active }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not update user.", "error");
        return;
      }
      setUsers((prev) =>
        prev.map((row) => (row._id === u._id ? data.user : row))
      );
      toast("Account status updated.", "info");
    } catch {
      toast("Network error.", "error");
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900">
          Settings, Currency & Team
        </h1>
        <p className="text-xs text-slate-500">
          Configure branding, billing currency, review discount rules, social
          links, and staff access
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#065F46]" />
              <CardTitle>Property & Currency</CardTitle>
            </div>
            <CardDescription>
              Displayed across the QR menu, receipts, and admin reports
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Input
              label="Hotel / Restaurant Name"
              value={hotelName}
              onChange={(e) => setHotelName(e.target.value)}
              required
            />
            <Input
              label="Subtitle / Tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />

            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Coins className="h-3.5 w-3.5 text-[#065F46]" />
                Currency Presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CURRENCY_PRESETS.map((preset) => (
                  <button
                    key={preset.code}
                    type="button"
                    onClick={() => {
                      setCurrencyCode(preset.code);
                      setCurrencySymbol(preset.symbol);
                    }}
                    className={cn(
                      "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      currencyCode === preset.code &&
                        currencySymbol === preset.symbol
                        ? "border-[#065F46] bg-emerald-50 text-[#065F46]"
                        : "border-[#D4DDD8] bg-white text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Currency Code"
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                placeholder="INR"
                required
              />
              <Input
                label="Currency Symbol"
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                placeholder="₹"
                required
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Percent className="h-4 w-4 text-[#065F46]" />
              <CardTitle>Guest Engagement & Review Discount</CardTitle>
            </div>
            <CardDescription>
              Configured links and discount applied when you approve a guest
              photo/video review
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Default Review Discount (%)
              </span>
              <div className="flex items-center gap-2">
                {["5", "10"].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setReviewDiscountPercent(pct)}
                    className={cn(
                      "h-10 rounded-xl border px-4 font-mono-tabular text-xs font-semibold cursor-pointer",
                      reviewDiscountPercent === pct
                        ? "border-[#065F46] bg-emerald-50 text-[#065F46]"
                        : "border-[#D4DDD8] bg-white text-slate-700"
                    )}
                  >
                    {pct}%
                  </button>
                ))}
                <div className="flex-1">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={reviewDiscountPercent}
                    onChange={(e) => setReviewDiscountPercent(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Input
              label="Instagram Profile URL"
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              leftIcon={<Instagram className="h-4 w-4" />}
              placeholder="https://www.instagram.com/yourhotel/"
            />

            <Input
              label="Google Business (GMB) Review URL"
              type="url"
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              leftIcon={<MapPin className="h-4 w-4" />}
              placeholder="https://g.page/r/your-place-id/review"
            />

            <div className="pt-2">
              <Button type="submit" loading={savingSettings} className="w-full">
                <Save className="h-4 w-4" />
                <span>Save All Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Staff & Admin Accounts</CardTitle>
            <CardDescription>
              Staff accounts only access the live Kitchen Order Display; Admin
              accounts manage the full hotel system
            </CardDescription>
          </div>
          <Button variant="outline" onClick={() => setUserModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            <span>Add Account</span>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#E9EEEC]">
            {users.map((u) => (
              <div
                key={u._id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl",
                      u.role === "admin"
                        ? "bg-emerald-50 text-[#065F46]"
                        : "bg-sky-50 text-sky-800"
                    )}
                  >
                    {u.role === "admin" ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <ChefHat className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {u.name}
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-[#E9EEEC] px-2.5 py-1 text-xs font-semibold capitalize text-slate-800">
                    {u.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleUserActive(u)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold cursor-pointer",
                      u.active
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    )}
                  >
                    {u.active ? "Active" : "Disabled"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Add Team Member"
        subtitle="Create a login for kitchen staff or another administrator"
      >
        <form onSubmit={handleCreateUser} className="flex flex-col gap-4">
          <Input
            label="Full Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Priya Kapoor"
            required
          />
          <Input
            label="Email Address"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="priya@hotel.local"
            required
          />
          <Input
            label="Password"
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            required
          />
          <Select
            label="Role"
            dropUp
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as "staff" | "admin")}
          >
            <option value="staff">Staff (Kitchen Display Only)</option>
            <option value="admin">Admin (Full Dashboard)</option>
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUserModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creatingUser}>
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
