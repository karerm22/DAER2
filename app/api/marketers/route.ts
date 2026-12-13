import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyMarketersAdmin } from "@/lib/supabase/marketers/admin-auth";

export const runtime = "nodejs";

const TABLE = "marketers";
const AUTH_DOMAIN = "marketers.dera3.com";

// التحقق من صلاحية الأدمن
async function checkAdmin() {
  const auth = await verifyMarketersAdmin();

  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.message },
      { status: auth.status }
    );
  }

  return null;
}

// GET: جلب جميع المسوقين
export async function GET() {
  try {
    const denied = await checkAdmin();
    if (denied) return denied;

    const admin = createAdminClient();

    const { data, error } = await admin
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ marketers: data || [] });
  } catch (error) {
    console.error("GET marketers error:", error);

    return NextResponse.json(
      { error: "حدث خطأ أثناء تحميل المسوقين." },
      { status: 500 }
    );
  }
}

// POST: إنشاء حساب مسوق جديد
export async function POST(request: Request) {
  try {
    const denied = await checkAdmin();
    if (denied) return denied;

    const body = await request.json();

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
        { error: "اسم المستخدم يجب أن يكون 3 إلى 30 حرفًا إنجليزيًا أو رقمًا." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "كلمة المرور يجب ألا تقل عن 8 أحرف." },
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
      !["percentage", "fixed"].includes(commissionType) ||
      !Number.isFinite(commissionValue) ||
      commissionValue < 0
    ) {
      return NextResponse.json(
        { error: "بيانات العمولة غير صحيحة." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const email = `${username}@${AUTH_DOMAIN}`;

    // التأكد من عدم تكرار اسم المستخدم أو كود المسوق
    const { data: existing, error: checkError } = await admin
      .from(TABLE)
      .select("id")
      .or(`username.eq.${username},code.eq.${code}`)
      .limit(1);

    if (checkError) throw checkError;

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "اسم المستخدم أو كود المسوق مستخدم بالفعل." },
        { status: 409 }
      );
    }

    // إنشاء حساب المسوق في Supabase Auth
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

    // إنشاء سجل المسوق في قاعدة البيانات
    const { data: marketer, error: insertError } = await admin
      .from(TABLE)
      .insert({
        auth_user_id: authData.user.id,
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

    if (insertError) {
      await admin.auth.admin.deleteUser(authData.user.id);
      throw insertError;
    }

    return NextResponse.json(
      {
        message: "تم إنشاء حساب المسوق بنجاح.",
        marketer,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST marketers error:", error);

    return NextResponse.json(
      { error: "تعذر إنشاء حساب المسوق." },
      { status: 500 }
    );
  }
}