import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const restaurantId = String(formData.get("restaurantId") ?? "").trim();

    if (!restaurantId) {
      return NextResponse.json(
        { error: "restaurantId is required for upload." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please choose an image file to upload." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5MB or smaller." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();

    // Verify ownership before uploading
    const { data: ownedRestaurants, error: ownerErr } = await supabase.rpc(
      "get_owner_restaurants",
      { p_owner_id: session.userId }
    );
    if (ownerErr) {
      return NextResponse.json({ error: ownerErr.message }, { status: 400 });
    }
    const ownsTarget = (
      (ownedRestaurants ?? []) as Array<{ id: string }>
    ).some((r) => r.id === restaurantId);

    if (!ownsTarget) {
      return NextResponse.json(
        { error: "You do not own this restaurant." },
        { status: 403 }
      );
    }

    const filePath = `restaurants/${restaurantId}/${crypto.randomUUID()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadErr } = await supabase.storage
      .from("food-images")
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        {
          error: `Storage upload failed: ${uploadErr.message}. Ensure migration 010_phase8_menu_management.sql has been executed.`,
        },
        { status: 400 }
      );
    }

    const { data: urlData } = supabase.storage
      .from("food-images")
      .getPublicUrl(filePath);

    return NextResponse.json({ url: urlData.publicUrl }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to upload food image.",
      },
      { status: 500 }
    );
  }
}
