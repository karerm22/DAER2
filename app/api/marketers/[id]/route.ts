import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// PATCH: تعديل بيانات المسوق بدون تسجيل دخول الأدمن
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "معرف المسوق غير صحيح." },
        { status: 400 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "بيانات الطلب غير صحيحة." },
        { status: 400 }
      );
    }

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

    // الاسم
    if (updates.name !== undefined) {
      if (
        typeof updates.name !== "string" ||
        !updates.name.trim() ||
        updates.name.length > 100
      ) {
        return NextResponse.json(
          { error: "اسم المسوق غير صحيح." },
          { status: 400 }
        );
      }

      updates.name = updates.name.trim();
    }

    // الأعداد
    for (const field of ["course_quota", "sold_courses"]) {
      if (updates[field] !== undefined) {
        const value = Number(updates[field]);

        if (!Number.isInteger(value) || value < 0) {
          return NextResponse.json(
            { error: `قيمة ${field} غير صحيحة.` },
            { status: 400 }
          );
        }

        updates[field] = value;
      }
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

    // نوع العمولة
    if (updates.commission_type !== undefined) {
      if (
        !["percentage", "fixed"].includes(
          String(updates.commission_type)
        )
      ) {
        return NextResponse.json(
          { error: "نوع العمولة غير صحيح." },
          { status: 400 }
        );
      }
    }

    // القيم المالية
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

    // حالة الحساب
    if (
      updates.is_active !== undefined &&
      typeof updates.is_active !== "boolean"
    ) {
      return NextResponse.json(
        { error: "حالة الحساب غير صحيحة." },
        { status: 400 }
      );
    }

    // كلمة المرور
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

    // تحديث كلمة المرور
    if (hasNewPassword) {
      const { error: passwordError } =
        await admin.auth.admin.updateUserById(
          current.auth_user_id,
          { password: body.password as string }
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

// DELETE: حذف المسوق وسجل حسابه
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "معرف المسوق غير صحيح." },
        { status: 400 }
      );
    }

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

    // حذف سجل المسوق
    const { error: deleteError } = await admin
      .from("marketers")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    // حذف حساب تسجيل الدخول المرتبط
    if (marketer.auth_user_id) {
      const { error: authDeleteError } =
        await admin.auth.admin.deleteUser(
          marketer.auth_user_id
        );

      if (authDeleteError) {
        console.error("Auth deletion error:", authDeleteError);

        return NextResponse.json({
          message: "تم حذف سجل المسوق، لكن تعذر حذف حساب تسجيل الدخول.",
          warning: true,
        });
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