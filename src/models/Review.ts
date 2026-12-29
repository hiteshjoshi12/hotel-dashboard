import mongoose, { Schema, type Model, type Document } from "mongoose";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface IReview extends Document {
  orderId?: mongoose.Types.ObjectId;
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  rating: number;
  comment: string;
  mediaUrl: string;
  mediaFileId: string;
  mediaType: "image" | "video";
  status: ReviewStatus;
  appliedDiscountPercent: number;
  reviewedBy: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: false,
    },
    orderNumber: { type: String, required: true, default: "GALLERY" },
    tableNumber: { type: Number, required: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    comment: { type: String, default: "", trim: true },
    mediaUrl: { type: String, required: true },
    mediaFileId: { type: String, default: "" },
    mediaType: { type: String, enum: ["image", "video"], required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    appliedDiscountPercent: { type: Number, default: 0, min: 0, max: 100 },
    reviewedBy: { type: String, default: "" },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

ReviewSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: { orderId: { $type: "objectId" } },
  }
);

export const Review: Model<IReview> =
  mongoose.models.Review || mongoose.model<IReview>("Review", ReviewSchema);
