import mongoose, { Schema, type Model, type Document } from "mongoose";

export type DietaryType = "veg" | "non-veg" | "vegan";

export interface IMenuItem extends Document {
  name: string;
  description: string;
  category: string;
  price: number;
  dietary: DietaryType;
  prepTimeMins: number;
  imageUrl: string;
  available: boolean;
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MenuItemSchema = new Schema<IMenuItem>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0 },
    dietary: {
      type: String,
      enum: ["veg", "non-veg", "vegan"],
      default: "veg",
    },
    prepTimeMins: { type: Number, default: 15, min: 1 },
    imageUrl: { type: String, default: "" },
    available: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const MenuItem: Model<IMenuItem> =
  mongoose.models.MenuItem ||
  mongoose.model<IMenuItem>("MenuItem", MenuItemSchema);
