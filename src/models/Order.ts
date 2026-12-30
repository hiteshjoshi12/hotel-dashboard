import mongoose, { Schema, type Model, type Document } from "mongoose";

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "paid"
  | "cancelled";

export type DiscountStatus =
  | "none"
  | "pending_review"
  | "approved"
  | "rejected";

export type OrderType = "dine_in" | "takeaway";

export interface IOrderItem {
  menuItemId: mongoose.Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  dietary: "veg" | "non-veg" | "vegan";
}

export interface IOrder extends Document {
  orderNumber: string;
  orderType: OrderType;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  notes: string;
  items: IOrderItem[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  finalTotal: number;
  discountStatus: DiscountStatus;
  status: OrderStatus;
  source: "customer_qr" | "admin";
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    dietary: {
      type: String,
      enum: ["veg", "non-veg", "vegan"],
      default: "veg",
    },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    orderType: {
      type: String,
      enum: ["dine_in", "takeaway"],
      default: "dine_in",
      index: true,
    },
    tableNumber: { type: Number, default: 0, index: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    notes: { type: String, default: "", trim: true },
    items: { type: [OrderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    discountAmount: { type: Number, default: 0, min: 0 },
    finalTotal: { type: Number, required: true, min: 0 },
    discountStatus: {
      type: String,
      enum: ["none", "pending_review", "approved", "rejected"],
      default: "none",
    },
    status: {
      type: String,
      enum: ["pending", "preparing", "ready", "served", "paid", "cancelled"],
      default: "pending",
      index: true,
    },
    source: {
      type: String,
      enum: ["customer_qr", "admin"],
      default: "customer_qr",
    },
  },
  { timestamps: true }
);

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
