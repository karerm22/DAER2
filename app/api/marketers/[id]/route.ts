import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyMarketersAdmin } from "@/lib/supabase/marketers/admin-auth";

export const runtime = "nodejs";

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

// PATCH: تعديل بيانات المسوق
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await checkAdmin();
    if (denied) return denied;

    const { id } = await params;
    const body = await request.json();
    const admin = createAdminClient();

    const { data: current, error: findError } = await admin
      .from("marketers")
      .select("*")
      .eq("id", id)
      .single();

    if (findError || !current) {
      return NextResponse.json(
        { error: "المسوق غير موجود." },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {};

    const allowedFields = [
      "name",
      "course_quota",
      "sold_courses",
      "sales_amount",
      "commission_type",
      "commission_value",
      "paid_amount",
      "is_active",
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    // التحقق من اسم المسوق
    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        return NextResponse.json(
          { error: "اسم المسوق مطلوب." },
          { status: 400 }
        );
      }

      updates.name = updates.name.trim();
    }

    // التحقق من عدد الكورسات المخصص
    if (updates.course_quota !== undefined) {
      const quota = Number(updates.course_quota);

      if (!Number.isInteger(quota) || quota < 0) {
        return NextResponse.json(
          { error: "عدد الكورسات المسموح بها غير صحيح." },
          { status: 400 }
        );
      }

      updates.course_quota = quota;
    }

    // التحقق من عدد الكورسات المباعة
    if (updates.sold_courses !== undefined) {
      const sold = Number(updates.sold_courses);

      if (!Number.isInteger(sold) || sold < 0) {
        return NextResponse.json(
          { error: "عدد الكورسات المباعة غير صحيح." },
          { status: 400 }
        );
      }

      updates.sold_courses = sold;
    }

    const finalQuota = Number(
      updates.course_quota ?? current.course_quota
    );

    const finalSold = Number(
      updates.sold_courses ?? current.sold_courses
    );

    if (finalSold > finalQuota) {
      return NextResponse.json(
        {
          error: "عدد الكورسات المباعة لا يمكن أن يتجاوز العدد المخصص.",
        },
        { status: 400 }
      );
    }

    // التحقق من نوع العمولة
    if (
      updates.commission_type !== undefined &&
      !["percentage", "fixed"].includes(
        String(updates.commission_type)
      )
    ) {
      return NextResponse.json(
        { error: "نوع العمولة غير صحيح." },
        { status: 400 }
      );
    }

    // التحقق من القيم المالية
    for (const field of [
      "sales_amount",
      "commission_value",
      "paid_amount",
    ]) {
      if (updates[field] !== undefined) {
        const value = Number(updates[field]);

        if (!Number.isFinite(value) || value < 0) {
          return NextResponse.json(
            { error: `قيمة ${field} غير صحيحة.` },
            { status: 400 }
          );
        }

        updates[field] = value;
      }
    }

    // التحقق من حالة الحساب
    if (
      updates.is_active !== undefined &&
      typeof updates.is_active !== "boolean"
    ) {
      return NextResponse.json(
        { error: "حالة الحساب غير صحيحة." },
        { status: 400 }
      );
    }

    // التحقق من كلمة المرور الجديدة
    const hasNewPassword =
      body.password !== undefined && body.password !== "";

    if (hasNewPassword) {
      if (
        typeof body.password !== "string" ||
        body.password.length < 8
      ) {
        return NextResponse.json(
          { error: "كلمة المرور يجب ألا تقل عن 8 أحرف." },
          { status: 400 }
        );
      }

      if (!current.auth_user_id) {
        return NextResponse.json(
          { error: "لا يوجد حساب دخول مرتبط بهذا المسوق." },
          { status: 400 }
        );
      }
    }

    if (
      Object.keys(updates).length === 0 &&
      !hasNewPassword
    ) {
      return NextResponse.json(
        { error: "لا توجد بيانات لتعديلها." },
        { status: 400 }
      );
    }

    // تحديث كلمة المرور إن وجدت
    if (hasNewPassword) {
      const { error: passwordError } =
        await admin.auth.admin.updateUserById(
          current.auth_user_id,
          { password: body.password }
        );

      if (passwordError) throw passwordError;
    }

    // تحديث بيانات المسوق
    let marketer = current;

    if (Object.keys(updates).length > 0) {
      const { data, error } = await admin
        .from("marketers")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) throw error;

      marketer = data;
    }

    return NextResponse.json({
      message: "تم تحديث بيانات المسوق بنجاح.",
      marketer,
    });
  } catch (error) {
    console.error("PATCH marketer error:", error);

    return NextResponse.json(
      { error: "حدث خطأ أثناء تعديل بيانات المسوق." },
      { status: 500 }
    );
  }
}

// DELETE: حذف المسوق
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await checkAdmin();
    if (denied) return denied;

    const { id } = await params;
    const admin = createAdminClient();

    const { data: marketer, error: findError } = await admin
      .from("marketers")
      .select("id, auth_user_id")
      .eq("id", id)
      .single();

    if (findError || !marketer) {
      return NextResponse.json(
        { error: "المسوق غير موجود." },
        { status: 404 }
      );
    }

    const { error: deleteError } = await admin
      .from("marketers")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    if (marketer.auth_user_id) {
      const { error: authDeleteError } =
        await admin.auth.admin.deleteUser(marketer.auth_user_id);

      if (authDeleteError) {
        console.error(
          "Auth user deletion error:",
          authDeleteError
        );

        return NextResponse.json(
          {
            message: "تم حذف سجل المسوق، لكن تعذر حذف حساب تسجيل الدخول.",
            warning: true,
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      message: "تم حذف المسوق بنجاح.",
    });
  } catch (error) {
    console.error("DELETE marketer error:", error);

    return NextResponse.json(
      { error: "حدث خطأ أثناء حذف المسوق." },
      { status: 500 }
    );
  }
}