export type DietaryType = "veg" | "non-veg" | "vegan";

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

export type ReviewStatus = "pending" | "approved" | "rejected";

export type OrderType = "dine_in" | "takeaway";

export interface SettingsDTO {
  _id: string;
  hotelName: string;
  tagline: string;
  currencyCode: string;
  currencySymbol: string;
  reviewDiscountPercent: number;
  instagramUrl: string;
  googleReviewUrl: string;
}

export interface TableDTO {
  _id: string;
  tableNumber: number;
  label: string;
  capacity: number;
  active: boolean;
  occupied?: boolean;
}

export interface MenuItemDTO {
  _id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  dietary: DietaryType;
  prepTimeMins: number;
  imageUrl: string;
  available: boolean;
  featured: boolean;
}

export interface OrderItemDTO {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  dietary: DietaryType;
}

export interface OrderDTO {
  _id: string;
  orderNumber: string;
  orderType?: OrderType;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  notes: string;
  items: OrderItemDTO[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  finalTotal: number;
  discountStatus: DiscountStatus;
  status: OrderStatus;
  source: "customer_qr" | "admin";
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDTO {
  _id: string;
  orderId?: string;
  orderNumber: string;
  tableNumber: number;
  customerName: string;
  customerPhone: string;
  rating: number;
  comment: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  status: ReviewStatus;
  appliedDiscountPercent: number;
  reviewedBy: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface UserDTO {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  active: boolean;
  createdAt: string;
}
