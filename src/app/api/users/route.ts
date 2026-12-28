import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ensureSeeded } from "@/lib/seed";
import { User } from "@/models/User";
import { requireRole } from "@/lib/api-auth";
import { isValidEmail, parseJsonBody } from "@/lib/validation";

export async function GET() {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const users = await User.find()
      .select("-passwordHash")
      .sort({ createdAt: 1 })
      .lean();
    return NextResponse.json({ users });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json(
      { error: "Failed to load users" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    const name = String(body.name || "")
      .trim()
      .slice(0, 80);
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    const role = body.role === "admin" ? "admin" : "staff";

    if (name.length < 2 || !isValidEmail(email)) {
      return NextResponse.json(
        { error: "Valid name and email address are required." },
        { status: 400 }
      );
    }

    if (password.length < 6 || password.length > 128) {
      return NextResponse.json(
        { error: "Password must be between 6 and 128 characters." },
        { status: 400 }
      );
    }

    const exists = await User.findOne({ email }).lean();
    if (exists) {
      return NextResponse.json(
        { error: "A user with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name,
      email,
      passwordHash,
      role,
      active: true,
    });

    return NextResponse.json(
      {
        user: {
          _id: created._id,
          name: created.name,
          email: created.email,
          role: created.role,
          active: created.active,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/users error:", err);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 }
    );
  }
}
