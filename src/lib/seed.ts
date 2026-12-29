import bcrypt from "bcryptjs";
import { connectDB } from "./mongodb";
import { User } from "@/models/User";
import { Settings } from "@/models/Settings";
import { Table } from "@/models/Table";
import { MenuItem } from "@/models/MenuItem";
import { Order } from "@/models/Order";
import { Review } from "@/models/Review";

declare global {
  var seedPromise: Promise<void> | undefined;
}

const DEFAULT_MENU_ITEMS = [
  {
    name: "Smoked Paneer Tikka",
    description:
      "Char-grilled cottage cheese marinated in hung curd, Kashmiri chilli, and roasted ajwain.",
    category: "Starters",
    price: 340,
    dietary: "veg" as const,
    prepTimeMins: 15,
    imageUrl: "https://www.themealdb.com/images/media/meals/xxpqsy1511452222.jpg",
    available: true,
    featured: true,
  },
  {
    name: "Crispy Lotus Stem Honey Chilli",
    description:
      "Crisp sliced lotus stem tossed with toasted sesame, spring onion, and wildflower glaze.",
    category: "Starters",
    price: 310,
    dietary: "vegan" as const,
    prepTimeMins: 12,
    imageUrl: "https://www.themealdb.com/images/media/meals/3m8yae1763257951.jpg",
    available: true,
    featured: false,
  },
  {
    name: "Malabar Pepper Chicken",
    description:
      "Slow-roasted boneless chicken finished with Tellicherry black pepper and curry leaves.",
    category: "Starters",
    price: 390,
    dietary: "non-veg" as const,
    prepTimeMins: 18,
    imageUrl: "https://www.themealdb.com/images/media/meals/qptpvt1487339892.jpg",
    available: true,
    featured: true,
  },
  {
    name: "24-Hour Dal Makhani",
    description:
      "Black urad lentils simmered overnight with vine-ripened tomato puree and cultured butter.",
    category: "Main Course",
    price: 420,
    dietary: "veg" as const,
    prepTimeMins: 20,
    imageUrl: "https://www.themealdb.com/images/media/meals/wuxrtu1483564410.jpg",
    available: true,
    featured: true,
  },
  {
    name: "Awadhi Paneer Lababdar",
    description:
      "Soft paneer cubes in a velvety cashew-tomato reduction infused with green cardamom.",
    category: "Main Course",
    price: 440,
    dietary: "veg" as const,
    prepTimeMins: 18,
    imageUrl: "https://www.themealdb.com/images/media/meals/urtpqw1487341253.jpg",
    available: true,
    featured: false,
  },
  {
    name: "Old Delhi Butter Chicken",
    description:
      "Tandoor-roasted chicken tikka simmered in silky fenugreek and tomato makhani gravy.",
    category: "Main Course",
    price: 495,
    dietary: "non-veg" as const,
    prepTimeMins: 22,
    imageUrl: "https://www.themealdb.com/images/media/meals/wyxwsp1486979827.jpg",
    available: true,
    featured: true,
  },
  {
    name: "Truffle Garlic Naan",
    description:
      "Hand-stretched leavened flatbread brushed with roasted garlic and white truffle oil.",
    category: "Breads & Rice",
    price: 135,
    dietary: "veg" as const,
    prepTimeMins: 8,
    imageUrl: "https://www.themealdb.com/images/media/meals/5mfmh01780158856.jpg",
    available: true,
    featured: false,
  },
  {
    name: "Subz Dum Biryani",
    description:
      "Aged basmati rice layered with seasonal vegetables, saffron milk, and caramelized shallots.",
    category: "Breads & Rice",
    price: 380,
    dietary: "veg" as const,
    prepTimeMins: 20,
    imageUrl: "https://www.themealdb.com/images/media/meals/xrttsx1487339558.jpg",
    available: true,
    featured: false,
  },
  {
    name: "Smoked Kokum Cooler",
    description:
      "House-infused kokum reduction shaken with crushed mint, roasted cumin, and sparkling water.",
    category: "Beverages",
    price: 165,
    dietary: "vegan" as const,
    prepTimeMins: 5,
    imageUrl: "https://www.thecocktaildb.com/images/media/drink/vuquyv1468876052.jpg",
    available: true,
    featured: false,
  },
  {
    name: "Artisanal Cold Brew Tonic",
    description:
      "Single-estate Chikmagalur cold brew poured over botanical tonic and fresh orange peel.",
    category: "Beverages",
    price: 195,
    dietary: "vegan" as const,
    prepTimeMins: 5,
    imageUrl: "https://www.thecocktaildb.com/images/media/drink/ytprxy1454513855.jpg",
    available: true,
    featured: true,
  },
  {
    name: "Saffron Pistachio Rasmalai",
    description:
      "Delicate poached milk dumplings steeped in chilled saffron-cardamom cream and crushed pistachios.",
    category: "Desserts",
    price: 230,
    dietary: "veg" as const,
    prepTimeMins: 8,
    imageUrl: "https://www.themealdb.com/images/media/meals/xqqqtu1511637379.jpg",
    available: true,
    featured: true,
  },
  {
    name: "Dark Chocolate Hazelnut Tart",
    description:
      "70% single-origin dark chocolate ganache in a crisp cocoa pastry shell with sea salt.",
    category: "Desserts",
    price: 280,
    dietary: "veg" as const,
    prepTimeMins: 10,
    imageUrl: "https://www.themealdb.com/images/media/meals/tqtywx1468317395.jpg",
    available: true,
    featured: false,
  },
];

export async function ensureSeeded(): Promise<void> {
  if (!global.seedPromise) {
    global.seedPromise = runSeed().catch((err) => {
      global.seedPromise = undefined;
      throw err;
    });
  }
  return global.seedPromise;
}

async function runSeed(): Promise<void> {
  await connectDB();
  await Review.syncIndexes().catch(() => {});

  // 1. Default Settings
  const existingSettings = await Settings.findOne({ key: "default" }).lean();
  if (!existingSettings) {
    await Settings.create({
      key: "default",
      hotelName: "Saffron & Stone Bistro",
      tagline: "Crafted Kitchen & Table Dining",
      currencyCode: "INR",
      currencySymbol: "₹",
      reviewDiscountPercent: 5,
      instagramUrl: "https://www.instagram.com/",
      googleReviewUrl: "https://www.google.com/maps",
    });
  }

  // 2. Default Admin & Staff Accounts
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const adminHash = await bcrypt.hash("admin123", 10);
    const staffHash = await bcrypt.hash("staff123", 10);
    await User.insertMany([
      {
        name: "Arjun Mehta",
        email: "admin@hotel.local",
        passwordHash: adminHash,
        role: "admin",
        active: true,
      },
      {
        name: "Rohan Verma",
        email: "staff@hotel.local",
        passwordHash: staffHash,
        role: "staff",
        active: true,
      },
    ]);
  }

  // 3. Default Tables (1 - 8)
  const tableCount = await Table.countDocuments();
  if (tableCount === 0) {
    await Table.insertMany([
      { tableNumber: 1, label: "Window Booth", capacity: 2, active: true },
      { tableNumber: 2, label: "Window Booth", capacity: 4, active: true },
      { tableNumber: 3, label: "Main Hall", capacity: 4, active: true },
      { tableNumber: 4, label: "Main Hall", capacity: 4, active: true },
      { tableNumber: 5, label: "Chef Counter", capacity: 2, active: true },
      { tableNumber: 6, label: "Courtyard Patio", capacity: 6, active: true },
      { tableNumber: 7, label: "Courtyard Patio", capacity: 4, active: true },
      { tableNumber: 8, label: "Private Alcove", capacity: 8, active: true },
    ]);
  }

  // 4. Default Menu Items (or backfill sample photos where imageUrl is empty)
  const menuCount = await MenuItem.countDocuments();
  let createdMenu: Awaited<ReturnType<typeof MenuItem.insertMany>> = [];
  if (menuCount === 0) {
    createdMenu = await MenuItem.insertMany(DEFAULT_MENU_ITEMS);
  } else {
    await Promise.all(
      DEFAULT_MENU_ITEMS.map((item) =>
        MenuItem.updateOne(
          { name: item.name, $or: [{ imageUrl: "" }, { imageUrl: { $exists: false } }] },
          { $set: { imageUrl: item.imageUrl } }
        )
      )
    );
  }

  // 5. Sample initial orders if empty
  const orderCount = await Order.countDocuments();
  if (orderCount === 0 && createdMenu.length >= 6) {
    const itemA = createdMenu[0];
    const itemB = createdMenu[3];
    const itemC = createdMenu[6];
    const itemD = createdMenu[5];
    const itemE = createdMenu[8];

    await Order.insertMany([
      {
        orderNumber: "ORD-1001",
        tableNumber: 5,
        customerName: "Kabir Sharma",
        customerPhone: "9876543210",
        notes: "Less spicy on the tikka",
        items: [
          {
            menuItemId: itemA._id,
            name: itemA.name,
            price: itemA.price,
            quantity: 1,
            dietary: itemA.dietary,
          },
          {
            menuItemId: itemB._id,
            name: itemB.name,
            price: itemB.price,
            quantity: 1,
            dietary: itemB.dietary,
          },
          {
            menuItemId: itemC._id,
            name: itemC.name,
            price: itemC.price,
            quantity: 2,
            dietary: itemC.dietary,
          },
        ],
        subtotal: itemA.price + itemB.price + itemC.price * 2,
        discountPercent: 0,
        discountAmount: 0,
        finalTotal: itemA.price + itemB.price + itemC.price * 2,
        discountStatus: "none",
        status: "preparing",
        source: "customer_qr",
      },
      {
        orderNumber: "ORD-1002",
        tableNumber: 2,
        customerName: "Ananya Rao",
        customerPhone: "9811223344",
        notes: "Serve beverages first",
        items: [
          {
            menuItemId: itemD._id,
            name: itemD.name,
            price: itemD.price,
            quantity: 1,
            dietary: itemD.dietary,
          },
          {
            menuItemId: itemE._id,
            name: itemE.name,
            price: itemE.price,
            quantity: 2,
            dietary: itemE.dietary,
          },
        ],
        subtotal: itemD.price + itemE.price * 2,
        discountPercent: 0,
        discountAmount: 0,
        finalTotal: itemD.price + itemE.price * 2,
        discountStatus: "none",
        status: "pending",
        source: "customer_qr",
      },
    ]);
  }
}
