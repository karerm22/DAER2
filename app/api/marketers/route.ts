import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const TABLE = "marketers";
const AUTH_DOMAIN = "marketers.dera3.com";

// GET: جلب جميع المسوقين بدون تسجيل دخول
export async function GET() {
  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      marketers: data || [],
    });
  } catch (error) {
    console.error("GET marketers error:", error);

    return NextResponse.json(
      { error: "حدث خطأ أثناء تحميل المسوقين." },
      { status: 500 }
    );
  }
}

// POST: إنشاء مسوق جديد بدون تسجيل دخول الأدمن
export async function POST(request: Request) {
  let createdUserId: string | null = null;

  try {
    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "بيانات الطلب غير صحيحة." },
        { status: 400 }
      );
    }

    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    const password = String(body.password || "");

    const courseQuota = Number(body.course_quota ?? 0);
    const commissionType = body.commission_type || "percentage";
    const commissionValue = Number(body.commission_value ?? 10);

    if (!name || !username || !code || !password) {
      return NextResponse.json(
        { error: "جميع البيانات الأساسية مطلوبة." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "اسم المستخدم يجب أن يكون من 3 إلى 30 حرفاً إنجليزياً أو رقماً." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور يجب ألا تقل عن 8 أحرف." },
        { status: 400 }
      );
    }

    if (code.length > 50 || name.length > 100) {
      return NextResponse.json(
        { error: "الاسم أو الكود أطول من المسموح." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(courseQuota) || courseQuota < 0) {
      return NextResponse.json(
        { error: "عدد الكورسات غير صحيح." },
        { status: 400 }
      );
    }

    if (
      !["percentage", "fixed"].includes(String(commissionType)) ||
      !Number.isFinite(commissionValue) ||
      commissionValue < 0
    ) {
      return NextResponse.json(
        { error: "بيانات العمولة غير صحيحة." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // التحقق من عدم تكرار اسم المستخدم
    const { data: existingUsername, error: usernameError } = await admin
      .from(TABLE)
      .select("id")
      .eq("username", username)
      .limit(1);

    if (usernameError) throw usernameError;

    if (existingUsername?.length) {
      return NextResponse.json(
        { error: "اسم المستخدم مستخدم بالفعل." },
        { status: 409 }
      );
    }

    // التحقق من عدم تكرار الكود
    const { data: existingCode, error: codeError } = await admin
      .from(TABLE)
      .select("id")
      .eq("code", code)
      .limit(1);

    if (codeError) throw codeError;

    if (existingCode?.length) {
      return NextResponse.json(
        { error: "كود المسوق مستخدم بالفعل." },
        { status: 409 }
      );
    }

    // إنشاء حساب المسوق في Supabase Auth
    const email = `${username}@${AUTH_DOMAIN}`;

    const { data: authData, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          name,
          username,
          role: "marketer",
        },
      });

    if (authError) throw authError;

    createdUserId = authData.user.id;

    // إضافة بيانات المسوق
    const { data: marketer, error: insertError } = await admin
      .from(TABLE)
      .insert({
        auth_user_id: createdUserId,
        name,
        username,
        code,
        course_quota: courseQuota,
        sold_courses: 0,
        sales_amount: 0,
        commission_type: commissionType,
        commission_value: commissionValue,
        paid_amount: 0,
        is_active: true,
      })
      .select("*")
      .single();

    if (insertError) throw insertError;

    return NextResponse.json(
      {
        message: "تم إنشاء حساب المسوق بنجاح.",
        marketer,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("POST marketers error:", error);

    // حذف حساب Auth إذا فشلت إضافة سجل المسوق
    if (createdUserId) {
      try {
        const admin = createAdminClient();
        await admin.auth.admin.deleteUser(createdUserId);
      } catch (cleanupError) {
        console.error("Auth cleanup error:", cleanupError);
      }
    }

    return NextResponse.json(
      { error: "تعذر إنشاء حساب المسوق." },
      { status: 500 }
    );
  }
}