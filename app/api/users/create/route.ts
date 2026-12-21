import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Sign in as an administrator." }, { status: 401 });
    const { data: { user: caller }, error: authError } = await admin.auth.getUser(token);
    if (authError || !caller) return NextResponse.json({ error: "Your session is invalid." }, { status: 401 });
    const { data: administrator, error: administratorError } = await admin
      .from("farm_administrators").select("user_id").eq("user_id", caller.id).maybeSingle();
    if (administratorError || !administrator) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    const {
      email,
      password,
      full_name,
      role,
    } = await req.json();

    if (typeof email !== "string" || typeof password !== "string" || typeof full_name !== "string" || !full_name.trim() || !email.trim() || password.length < 8 || !["supervisor", "staff"].includes(role)) {
      return NextResponse.json({ error: "Enter a name, email, password of at least 8 characters, and a valid non-administrator role." }, { status: 400 });
    }

    const { data, error } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    const user = data.user;

    const { error: profileError } =
      await admin.from("profiles").insert({
        id: user.id,
        full_name,
        role,
      });

    if (profileError) {
      return NextResponse.json(
        { error: profileError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      user: { id: user.id },
    });

  } catch (err) {
    console.error(err);

    return NextResponse.json(
      { error: "Server Error" },
      { status: 500 }
    );
  }
}
