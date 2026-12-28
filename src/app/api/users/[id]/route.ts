import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/seed";
import { User } from "@/models/User";
import { requireRole } from "@/lib/api-auth";
import { isValidObjectId, parseJsonBody } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    await ensureSeeded();
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const parsed = await parseJsonBody<Record<string, unknown>>(request);
    if ("error" in parsed) return parsed.error;
    const body = parsed.data;

    if (id === auth.session.userId && body.active === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active account." },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {};
    if (typeof body.active === "boolean") update.active = body.active;
    if (body.role === "admin" || body.role === "staff") update.role = body.role;
    if (typeof body.name === "string") {
      const name = body.name.trim().slice(0, 80);
      if (name.length < 2) {
        return NextResponse.json(
          { error: "Name must be at least 2 characters." },
          { status: 400 }
        );
      }
      update.name = name;
    }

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
