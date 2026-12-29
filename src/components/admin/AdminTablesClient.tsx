"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Plus,
  QrCode,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/format";
import type { TableDTO } from "@/types";

export function AdminTablesClient({
  initialTables,
  hotelName,
}: {
  initialTables: TableDTO[];
  hotelName: string;
}) {
  const { toast } = useToast();
  const [tables, setTables] = useState<TableDTO[]>(initialTables);
  const [qrMap, setQrMap] = useState<Record<number, string>>({});
  const [origin, setOrigin] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableDTO | null>(null);
  const [tableNumber, setTableNumber] = useState("");
  const [label, setLabel] = useState("Main Hall");
  const [capacity, setCapacity] = useState("4");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!origin) return;
    let active = true;
    async function generateAll() {
      const next: Record<number, string> = {};
      for (const t of tables) {
        const url = `${origin}/menu?table=${t.tableNumber}`;
        next[t.tableNumber] = await QRCode.toDataURL(url, {
          width: 320,
          margin: 2,
          color: { dark: "#0F172A", light: "#FFFFFF" },
        });
      }
      if (active) setQrMap(next);
    }
    generateAll();
    return () => {
      active = false;
    };
  }, [tables, origin]);

  function openCreateModal() {
    setEditingTable(null);
    setTableNumber("");
    setLabel("Main Hall");
    setCapacity("4");
    setModalOpen(true);
  }

  function openEditModal(t: TableDTO) {
    setEditingTable(t);
    setTableNumber(String(t.tableNumber));
    setLabel(t.label);
    setCapacity(String(t.capacity));
    setModalOpen(true);
  }

  async function handleSaveTable(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const payload = {
      tableNumber: Number(tableNumber),
      label: label.trim(),
      capacity: Number(capacity || 4),
    };

    try {
      const res = await fetch(
        editingTable ? `/api/tables/${editingTable._id}` : "/api/tables",
        {
          method: editingTable ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not save table.", "error");
        setSaving(false);
        return;
      }

      if (editingTable) {
        setTables((prev) =>
          prev
            .map((row) => (row._id === editingTable._id ? data.table : row))
            .sort((a, b) => a.tableNumber - b.tableNumber)
        );
        toast(`Table ${data.table.tableNumber} updated.`, "success");
      } else {
        setTables((prev) =>
          [...prev, data.table].sort((a, b) => a.tableNumber - b.tableNumber)
        );
        toast(`Table ${data.table.tableNumber} added.`, "success");
      }

      setModalOpen(false);
    } catch {
      toast("Network error.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleTableActive(t: TableDTO) {
    try {
      const res = await fetch(`/api/tables/${t._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !t.active }),
      });
      const data = await res.json();
      if (res.ok && data.table) {
        setTables((prev) =>
          prev.map((row) => (row._id === t._id ? data.table : row))
        );
      }
    } catch {
      toast("Failed to update table.", "error");
    }
  }

  async function deleteTable(t: TableDTO) {
    try {
      const res = await fetch(`/api/tables/${t._id}`, { method: "DELETE" });
      if (!res.ok) return;
      setTables((prev) => prev.filter((row) => row._id !== t._id));
      toast(`Table ${t.tableNumber} removed.`, "info");
    } catch {
      toast("Network error.", "error");
    }
  }

  function downloadQR(tableNum: number) {
    const dataUrl = qrMap[tableNum];
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${hotelName.toLowerCase().replace(/\s+/g, "-")}-table-${tableNum}-qr.png`;
    link.click();
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Tables & QR Scanners
          </h1>
          <p className="text-xs text-slate-500">
            Each table gets a dedicated QR code that pre-fills its table number
            on scan
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Add Table</span>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((t) => {
          const qrSrc = qrMap[t.tableNumber];
          const menuLink = `/menu?table=${t.tableNumber}`;
          return (
            <Card
              key={t._id}
              className={cn(
                "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                !t.active && "opacity-65"
              )}
            >
              <CardContent className="flex flex-col items-center p-5 text-center">
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono-tabular rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                    Table {t.tableNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleTableActive(t)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer",
                      t.active
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    )}
                  >
                    {t.active ? "Active" : "Paused"}
                  </button>
                </div>

                <div className="mt-4 flex h-40 w-40 items-center justify-center rounded-2xl border border-[#DBE3DF] bg-white p-2.5">
                  {qrSrc ? (
                    <img
                      src={qrSrc}
                      alt={`QR code for Table ${t.tableNumber}`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <QrCode className="h-10 w-10 text-slate-300" />
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {t.label}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                  <Users className="h-3 w-3" />
                  <span>{t.capacity} Seats</span>
                </p>

                <div className="mt-4 flex w-full items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => downloadQR(t.tableNumber)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>PNG</span>
                  </Button>
                  <a
                    href={menuLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-[#D4DDD8] bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Test</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openEditModal(t)}
                    aria-label={`Edit Table ${t.tableNumber}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4DDD8] text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTable(t)}
                    aria-label={`Delete Table ${t.tableNumber}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4DDD8] text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingTable
            ? `Edit Table ${editingTable.tableNumber}`
            : "Add Dining Table"
        }
        subtitle={
          editingTable
            ? "Update table number, section, or seating capacity (QR refreshes automatically)"
            : "Creates a table record and generates its QR menu link"
        }
      >
        <form onSubmit={handleSaveTable} className="flex flex-col gap-4">
          <Input
            label="Table Number"
            type="number"
            min={1}
            max={500}
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="e.g. 9"
            required
          />
          <Input
            label="Section / Label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Main Hall, Rooftop, Courtyard..."
            required
          />
          <Input
            label="Seating Capacity"
            type="number"
            min={1}
            max={30}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingTable ? "Save Changes" : "Create Table"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
