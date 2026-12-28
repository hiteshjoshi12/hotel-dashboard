import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { User } from "@/models/User";
import { requireRole } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = await request.json();

    if (id === auth.session.userId && body.active === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active account." },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {};
    if (typeof body.active === "boolean") update.active = body.active;
    if (body.role === "admin" || body.role === "staff") update.role = body.role;
    if (typeof body.name === "string" && body.name.trim())
      update.name = body.name.trim();

    const user = await User.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    )
      .select("-passwordHash")
      .lean();

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    console.error("PATCH /api/users/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 }
    );
  }
}
