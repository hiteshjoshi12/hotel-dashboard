import mongoose, { Schema, type Model, type Document } from "mongoose";

export interface ISettings extends Document {
  key: string;
  hotelName: string;
  tagline: string;
  currencyCode: string;
  currencySymbol: string;
  reviewDiscountPercent: number;
  instagramUrl: string;
  googleReviewUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettings>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    hotelName: {
      type: String,
      required: true,
      default: "Saffron & Stone Bistro",
    },
    tagline: {
      type: String,
      default: "Crafted Kitchen & Table Dining",
    },
    currencyCode: { type: String, default: "INR" },
    currencySymbol: { type: String, default: "₹" },
    reviewDiscountPercent: { type: Number, default: 5, min: 0, max: 100 },
    instagramUrl: { type: String, default: "https://www.instagram.com/" },
    googleReviewUrl: { type: String, default: "https://www.google.com/maps" },
  },
  { timestamps: true }
);

export const Settings: Model<ISettings> =
  mongoose.models.Settings ||
  mongoose.model<ISettings>("Settings", SettingsSchema);
