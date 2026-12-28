"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  UtensilsCrossed,
  Clock,
  Award,
  UploadCloud,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { DietaryMark } from "@/components/ui/DietaryMark";
import { DishImage } from "@/components/ui/DishImage";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatCurrency } from "@/lib/format";
import { uploadFileToImageKit } from "@/lib/upload-imagekit";
import type { DietaryType, MenuItemDTO, SettingsDTO } from "@/types";

const PRESET_CATEGORIES = [
  "Starters",
  "Main Course",
  "Breads & Rice",
  "Beverages",
  "Desserts",
];

export function AdminMenuClient({
  initialItems,
  settings,
}: {
  initialItems: MenuItemDTO[];
  settings: SettingsDTO;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<MenuItemDTO[]>(initialItems);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDTO | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Starters");
  const [price, setPrice] = useState("");
  const [dietary, setDietary] = useState<DietaryType>("veg");
  const [prepTimeMins, setPrepTimeMins] = useState("15");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [featured, setFeatured] = useState(false);
  const [available, setAvailable] = useState(true);

  const categories = useMemo(() => {
    const existing = Array.from(new Set(items.map((i) => i.category)));
    return ["All", ...existing];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "All" && item.category !== categoryFilter)
        return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, categoryFilter, search]);

  function openCreateModal() {
    setEditingItem(null);
    setName("");
    setCategory("Starters");
    setPrice("");
    setDietary("veg");
    setPrepTimeMins("15");
    setDescription("");
    setImageUrl("");
    setFeatured(false);
    setAvailable(true);
    setModalOpen(true);
  }

  function openEditModal(item: MenuItemDTO) {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setPrice(String(item.price));
    setDietary(item.dietary);
    setPrepTimeMins(String(item.prepTimeMins));
    setDescription(item.description);
    setImageUrl(item.imageUrl);
    setFeatured(item.featured);
    setAvailable(item.available);
    setModalOpen(true);
  }

  async function handleImageFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Please choose an image file.", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast("Dish image must be under 10 MB.", "error");
      return;
    }
    setUploadingImage(true);
    try {
      const uploaded = await uploadFileToImageKit({
        file,
        scope: "menu",
      });
      setImageUrl(uploaded.url);
      toast("Dish photo uploaded to ImageKit.", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Image upload failed.",
        "error"
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: name.trim(),
      category: category.trim(),
      price: Number(price),
      dietary,
      prepTimeMins: Number(prepTimeMins || 15),
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      featured,
      available,
    };

    try {
      const res = await fetch(
        editingItem ? `/api/menu/${editingItem._id}` : "/api/menu",
        {
          method: editingItem ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not save menu item.", "error");
        setSaving(false);
        return;
      }

      if (editingItem) {
        setItems((prev) =>
          prev.map((i) => (i._id === editingItem._id ? data.item : i))
        );
        toast("Menu item updated.", "success");
      } else {
        setItems((prev) => [...prev, data.item]);
        toast("Menu item added.", "success");
      }
      setModalOpen(false);
    } catch {
      toast("Network error.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailable(item: MenuItemDTO) {
    try {
      const res = await fetch(`/api/menu/${item._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available: !item.available }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setItems((prev) =>
          prev.map((i) => (i._id === item._id ? data.item : i))
        );
        toast(
          `${item.name} marked ${data.item.available ? "available" : "sold out"}.`,
          "info"
        );
      }
    } catch {
      toast("Failed to update availability.", "error");
    }
  }

  async function handleDelete(item: MenuItemDTO) {
    try {
      const res = await fetch(`/api/menu/${item._id}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Could not delete item.", "error");
        return;
      }
      setItems((prev) => prev.filter((i) => i._id !== item._id));
      toast("Menu item deleted.", "info");
    } catch {
      toast("Network error.", "error");
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Menu & Pricing Catalog
          </h1>
          <p className="text-xs text-slate-500">
            Upload dish photos, manage categories, rates ({settings.currencySymbol}), and availability
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Add Dish</span>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="h-9 w-full rounded-xl border border-[#D4DDD8] bg-[#F4F6F5] pr-3 pl-9 text-xs focus:border-[#065F46] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  categoryFilter === cat
                    ? "bg-[#065F46] text-white"
                    : "bg-[#E9EEEC] text-slate-700 hover:bg-[#DCE4E0]"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No menu items found"
          description="Add your first dish or clear your category filter."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              <span>Add Dish</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <Card
              key={item._id}
              className={cn(
                "group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                !item.available && "opacity-70 bg-slate-50"
              )}
            >
              <div className="relative">
                <DishImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-40 w-full border-b border-[#E9EEEC]"
                />
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {item.featured && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2 py-0.5 text-[10px] font-semibold text-amber-800 backdrop-blur-xs">
                      <Award className="h-3 w-3" />
                      Chef Pick
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleAvailable(item)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs cursor-pointer",
                      item.available
                        ? "border border-emerald-200 bg-emerald-50/95 text-emerald-800"
                        : "bg-slate-800/90 text-white"
                    )}
                  >
                    {item.available ? "Available" : "Sold Out"}
                  </button>
                </div>
              </div>

              <CardContent className="flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <DietaryMark type={item.dietary} />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.category}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    {item.name}
                  </h3>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E9EEEC] pt-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular text-base font-bold text-slate-900">
                      {formatCurrency(item.price, settings.currencySymbol)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="h-3 w-3" />
                      {item.prepTimeMins}m
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4DDD8] text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4DDD8] text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? "Edit Menu Item" : "Add New Dish"}
        subtitle="Upload a food photo or provide an image URL for the guest QR menu"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          {/* Dish Photo Upload Section */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700">
              Dish Photo
            </span>
            {imageUrl ? (
              <div className="relative overflow-hidden rounded-2xl border border-[#DBE3DF] bg-slate-100">
                <img
                  src={imageUrl}
                  alt="Dish preview"
                  className="h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  aria-label="Remove dish photo"
                  className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CFD9D4] bg-[#F4F6F5] px-4 py-5 text-center transition-colors hover:border-[#065F46]/50 hover:bg-emerald-50/40">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                {uploadingImage ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading dish image...</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="h-6 w-6 text-[#065F46]" />
                    <p className="mt-1.5 text-xs font-semibold text-slate-800">
                      Click to upload food photo
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      JPG, PNG, WEBP up to 10 MB
                    </p>
                  </>
                )}
              </label>
            )}

            <div className="mt-2">
              <Input
                placeholder="Or paste an image URL (https://...)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>
          </div>

          <Input
            label="Dish Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Smoked Paneer Tikka"
            required
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Category"
                list="menu-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
              <datalist id="menu-categories">
                {PRESET_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <Input
              label={`Price (${settings.currencySymbol})`}
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="340"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Dietary Type"
              value={dietary}
              onChange={(e) => setDietary(e.target.value as DietaryType)}
            >
              <option value="veg">Veg</option>
              <option value="vegan">Vegan</option>
              <option value="non-veg">Non-Veg</option>
            </Select>
            <Input
              label="Prep Time (mins)"
              type="number"
              min={1}
              value={prepTimeMins}
              onChange={(e) => setPrepTimeMins(e.target.value)}
            />
          </div>

          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short appetizing description of ingredients..."
          />

          <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#065F46]"
              />
              <span>Available to order</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#065F46]"
              />
              <span>Mark as Chef Pick</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving || uploadingImage}>
              {editingItem ? "Save Changes" : "Create Dish"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
