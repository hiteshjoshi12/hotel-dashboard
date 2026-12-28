import mongoose, { Schema, type Model, type Document } from "mongoose";

export interface ITable extends Document {
  tableNumber: number;
  label: string;
  capacity: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TableSchema = new Schema<ITable>(
  {
    tableNumber: { type: Number, required: true, unique: true, min: 1 },
    label: { type: String, default: "Main Hall", trim: true },
    capacity: { type: Number, default: 4, min: 1, max: 30 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Table: Model<ITable> =
  mongoose.models.Table || mongoose.model<ITable>("Table", TableSchema);
