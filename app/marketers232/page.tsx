"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";

type Marketer = {
  id: string;
  name: string;
  username: string;
  code: string;
  whatsapp: string;
  course_quota: number;
  sold_courses: number;
  sales_amount: number;
  commission_type: "percentage" | "fixed";
  commission_value: number;
  paid_amount: number;
  is_active: boolean;
  created_at: string;
};

type Activity = {
  id: string;
  marketer_id: string;
  marketer_name: string;
  action: string;
  details: string;
  created_at: string;
};

type Tab = "home" | "create" | "list";

const STORAGE_KEY = "dera3_marketers_v1";
const ADMIN_PHONE = "01040414502";

const inputClass =
  "w-full min-w-0 rounded-xl border border-white/10 bg-[#0d1913] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/60";

const emptyForm = {
  name: "",
  username: "",
  code: "",
  whatsapp: "",
};

const money = (value: number) =>
  `${Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} ج.م`;

function makeId() {
  return crypto.randomUUID();
}

function commission(m: Marketer) {
  return m.commission_type === "percentage"
    ? (m.sales_amount * m.commission_value) / 100
    : m.sold_courses * m.commission_value;
}

function normalizeMarketer(m: any): Marketer {
  return {
    id: String(m.id || makeId()),
    name: String(m.name || ""),
    username: String(m.username || ""),
    code: String(m.code || ""),
    whatsapp: String(m.whatsapp || ""),
    course_quota: Number(m.course_quota || 0),
    sold_courses: Number(m.sold_courses || 0),
    sales_amount: Number(m.sales_amount || 0),
    commission_type:
      m.commission_type === "fixed" ? "fixed" : "percentage",
    commission_value: Number(m.commission_value ?? 10),
    paid_amount: Number(m.paid_amount || 0),
    is_active: m.is_active !== false,
    created_at: String(m.created_at || new Date().toISOString()),
  };
}

function isValidMarketer(m: any) {
  return (
    m &&
    typeof m.id === "string" &&
    typeof m.name === "string" &&
    typeof m.username === "string" &&
    typeof m.code === "string" &&
    typeof m.course_quota === "number" &&
    typeof m.sold_courses === "number" &&
    typeof m.sales_amount === "number" &&
    typeof m.commission_value === "number" &&
    typeof m.paid_amount === "number" &&
    (m.commission_type === "percentage" ||
      m.commission_type === "fixed") &&
    typeof m.is_active === "boolean"
  );
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("ar-EG");
}

function normalizeWhatsAppNumber(phone: string) {
  let number = phone.replace(/\D/g, "");

  if (number.startsWith("00")) {
    number = number.slice(2);
  }

  if (number.startsWith("0")) {
    number = "20" + number.slice(1);
  } else if (number.startsWith("1") && number.length === 10) {
    number = "20" + number;
  }

  return number;
}

export default function Marketers28Page() {
  const [tab, setTab] = useState<Tab>("home");
  const [marketers, setMarketers] = useState<Marketer[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [storageWritable, setStorageWritable] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);

  // تحميل البيانات المحفوظة
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved !== null) {
        const parsed = JSON.parse(saved);

        const oldMarketers = Array.isArray(parsed)
          ? parsed
          : parsed.marketers;

        if (
          !Array.isArray(oldMarketers) ||
          !oldMarketers.every(isValidMarketer)
        ) {
          throw new Error("تنسيق البيانات غير صحيح.");
        }

        setMarketers(oldMarketers.map(normalizeMarketer));

        const oldActivities =
          !Array.isArray(parsed) && Array.isArray(parsed.activities)
            ? parsed.activities
            : [];

        setActivities(
          Array.isArray(oldActivities) ? oldActivities : []
        );
      }

      setStorageWritable(true);
    } catch {
      setError(
        "تعذر قراءة البيانات المحفوظة. لم يتم استبدالها أو حذفها."
      );
      setStorageWritable(false);
    } finally {
      setStorageReady(true);
    }
  }, []);

  // الحفظ التلقائي
  useEffect(() => {
    if (!storageReady || !storageWritable) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ marketers, activities })
      );
    } catch {
      setError("تعذر حفظ البيانات. تحقق من مساحة تخزين المتصفح.");
    }
  }, [marketers, activities, storageReady, storageWritable]);

  const selected = marketers.find((m) => m.id === selectedId);

  function showNotice(message: string) {
    setNotice(message);
    setError("");
    window.setTimeout(() => setNotice(""), 4500);
  }

  function addActivity(
    marketer: Marketer,
    action: string,
    details: string
  ) {
    const entry: Activity = {
      id: makeId(),
      marketer_id: marketer.id,
      marketer_name: marketer.name,
      action,
      details,
      created_at: new Date().toISOString(),
    };

    setActivities((previous) => [entry, ...previous].slice(0, 1000));
  }

  // حذف حساب المسوق
  function deleteMarketer(marketer: Marketer) {
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف المسوق "${marketer.name}"؟\n\nسيتم حذف حسابه من القائمة، مع الاحتفاظ بسجل نشاطه في سجل الإدارة.\n\nلا يمكن التراجع عن هذه العملية.`
    );

    if (!confirmed) return;

    addActivity(
      marketer,
      "حذف مسوق",
      `تم حذف حساب المسوق ${marketer.name} (${marketer.code}) بواسطة الإدارة.`
    );

    setMarketers((previous) =>
      previous.filter((m) => m.id !== marketer.id)
    );

    if (selectedId === marketer.id) {
      setSelectedId("");
    }

    showNotice(`تم حذف حساب ${marketer.name}.`);
  }

  // تصفير سجل حساب المسوق المالي والمبيعات فقط
  function resetMarketerRecord(marketer: Marketer) {
    const confirmed = window.confirm(
      `هل تريد تصفير سجل المسوق ${marketer.name}؟\n\nسيتم تصفير:\n• عدد الكورسات المباعة\n• إجمالي المبيعات\n• المبالغ المدفوعة\n\nسيتم الاحتفاظ ببيانات الحساب والكورسات المسموحة ونوع العمولة وقيمتها.\n\nسجل النشاط العام لن يتم مسحه.`
    );

    if (!confirmed) return;

    const updated: Marketer = {
      ...marketer,
      sold_courses: 0,
      sales_amount: 0,
      paid_amount: 0,
    };

    setMarketers((previous) =>
      previous.map((m) => (m.id === marketer.id ? updated : m))
    );

    addActivity(
      marketer,
      "تصفير سجل المسوق",
      `تم تصفير المبيعات والكورسات المباعة والمبالغ المدفوعة للمسوق ${marketer.name}. تم الاحتفاظ ببيانات الحساب وإعدادات العمولة.`
    );

    showNotice(`تم تصفير سجل ${marketer.name} بنجاح.`);
  }

  // مسح سجل النشاط فقط دون المساس ببيانات المسوقين
  function clearAllActivities() {
    if (activities.length === 0) {
      setError("سجل النشاط فارغ بالفعل.");
      return;
    }

    const confirmed = window.confirm(
      "هل تريد مسح سجل النشاط بالكامل؟\n\nسيتم حذف سجل النشاط فقط.\nلن تتأثر حسابات المسوقين أو المبيعات أو العمولات أو بيانات الدخول."
    );

    if (!confirmed) return;

    setActivities([]);
    showNotice("تم مسح سجل النشاط فقط. بيانات المسوقين لم تتغير.");
  }

  const totals = useMemo(() => {
    const sales = marketers.reduce(
      (sum, m) => sum + m.sales_amount,
      0
    );

    const due = marketers.reduce(
      (sum, m) => sum + commission(m),
      0
    );

    const paid = marketers.reduce(
      (sum, m) => sum + m.paid_amount,
      0
    );

    return {
      count: marketers.length,
      active: marketers.filter((m) => m.is_active).length,
      inactive: marketers.filter((m) => !m.is_active).length,
      sold: marketers.reduce((sum, m) => sum + m.sold_courses, 0),
      sales,
      due,
      paid,
      remaining: due - paid,
    };
  }, [marketers]);

  const filtered = marketers.filter((m) => {
    const q = search.toLowerCase();

    return (
      m.name.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q) ||
      m.code.toLowerCase().includes(q) ||
      m.whatsapp.includes(q)
    );
  });

  async function createMarketer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (creating) return;

    setCreating(true);
    setError("");

    try {
      const username = form.username.trim().toLowerCase();
      const code = form.code.trim().toUpperCase();
      const whatsapp = form.whatsapp.replace(/\s+/g, "").trim();

      if (
        !form.name.trim() ||
        !username ||
        !code ||
        !whatsapp
      ) {
        throw new Error("يرجى إكمال جميع البيانات.");
      }

      if (!/^[0-9+]{8,16}$/.test(whatsapp)) {
        throw new Error("يرجى إدخال رقم واتساب صحيح.");
      }

      if (
        marketers.some(
          (m) =>
            m.username.toLowerCase() === username ||
            m.code.toUpperCase() === code
        )
      ) {
        throw new Error("اسم المستخدم أو كود المسوق مستخدم بالفعل.");
      }

      const marketer: Marketer = {
        id: makeId(),
        name: form.name.trim(),
        username,
        code,
        whatsapp,
        course_quota: 0,
        sold_courses: 0,
        sales_amount: 0,
        commission_type: "percentage",
        commission_value: 10,
        paid_amount: 0,
        is_active: true,
        created_at: new Date().toISOString(),
      };

      setMarketers((previous) => [...previous, marketer]);

      addActivity(
        marketer,
        "إنشاء مسوق",
        `تم إنشاء حساب المسوق ${marketer.name} بالمعرف ${marketer.code}.`
      );

      setForm(emptyForm);
      setSelectedId(marketer.id);
      setTab("list");

      showNotice("تم إنشاء المسوق وحفظ بياناته بنجاح.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "حدث خطأ أثناء إنشاء المسوق."
      );
    } finally {
      setCreating(false);
    }
  }

  function updateSelected(changes: Partial<Marketer>) {
    if (!selected) return;

    const labels: Record<string, string> = {
      whatsapp: "رقم واتساب",
      course_quota: "عدد الكورسات المسموحة",
      sold_courses: "عدد الكورسات المباعة",
      sales_amount: "إجمالي المبيعات",
      commission_type: "نوع العمولة",
      commission_value: "قيمة العمولة",
      paid_amount: "المبالغ المدفوعة",
      is_active: "حالة الحساب",
    };

    const descriptions = Object.entries(changes)
      .filter(
        ([key, value]) =>
          selected[key as keyof Marketer] !== value
      )
      .map(([key, value]) => {
        let displayValue = String(value);

        if (key === "is_active") {
          displayValue = value ? "نشط" : "موقوف";
        }

        if (key === "commission_type") {
          displayValue =
            value === "fixed"
              ? "مبلغ ثابت لكل كورس"
              : "نسبة مئوية";
        }

        return `${labels[key] || key}: ${displayValue}`;
      });

    if (descriptions.length > 0) {
      addActivity(
        selected,
        "تعديل بيانات",
        descriptions.join("، ")
      );
    }

    setMarketers((previous) =>
      previous.map((m) =>
        m.id === selected.id ? { ...m, ...changes } : m
      )
    );
  }

  function saveSelected() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ marketers, activities })
      );
      showNotice("تم حفظ بيانات المسوق بنجاح.");
    } catch {
      setError("فشل حفظ البيانات.");
    }
  }

  function exportData() {
    try {
      const backup = {
        app: "DERA3 CYBER",
        version: 2,
        exported_at: new Date().toISOString(),
        marketers,
        activities,
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `DERA3-Marketers-${Date.now()}.json`;
      link.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotice("تم تصدير النسخة الاحتياطية.");
    } catch {
      setError("تعذر تصدير البيانات.");
    }
  }

  async function importData(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const importedRaw = Array.isArray(parsed)
        ? parsed
        : parsed.marketers;

      if (
        !Array.isArray(importedRaw) ||
        !importedRaw.every(isValidMarketer)
      ) {
        throw new Error("ملف النسخة الاحتياطية غير صحيح.");
      }

      const imported = importedRaw.map(normalizeMarketer);
      const usernames = imported.map((m) =>
        m.username.toLowerCase()
      );
      const codes = imported.map((m) => m.code.toUpperCase());

      if (
        new Set(usernames).size !== usernames.length ||
        new Set(codes).size !== codes.length
      ) {
        throw new Error("النسخة تحتوي على حسابات أو أكواد مكررة.");
      }

      if (
        !window.confirm(
          "سيتم استبدال جميع البيانات الحالية بالنسخة المستوردة. هل تريد المتابعة؟"
        )
      ) {
        return;
      }

      const importedActivities =
        !Array.isArray(parsed) && Array.isArray(parsed.activities)
          ? parsed.activities
          : [];

      const newData = {
        marketers: imported,
        activities: importedActivities,
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));

      setMarketers(imported);
      setActivities(importedActivities);
      setSelectedId("");

      showNotice("تم استيراد البيانات بنجاح.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "فشل استيراد البيانات."
      );
    } finally {
      e.target.value = "";
    }
  }

  // تقرير الإدارة بدون سجل النشاط
  function sendAdminReport() {
    if (marketers.length === 0) {
      setError("لا توجد بيانات مسوقين لإرسالها.");
      return;
    }

    const adminNumber = normalizeWhatsAppNumber(ADMIN_PHONE);

    if (!adminNumber || adminNumber.length < 10) {
      setError("رقم واتساب الإدارة غير صحيح.");
      return;
    }

    const reportDate = new Date().toLocaleString("ar-EG");

    const marketerReports = marketers.map((m, index) => {
      const due = commission(m);
      const remaining = due - m.paid_amount;

      return [
        `👤 *${index + 1}. ${m.name}*`,
        "──────────────────",
        `🆔 كود المسوق: ${m.code}`,
        `👨‍💻 اسم المستخدم: ${m.username}`,
        `📱 واتساب: ${m.whatsapp}`,
        `📅 تاريخ الإنشاء: ${formatDate(m.created_at)}`,
        `🔘 الحالة: ${m.is_active ? "🟢 نشط" : "🔴 موقوف"}`,
        "",
        `📚 الكورسات المسموحة: ${m.course_quota}`,
        `🎓 الكورسات المباعة: ${m.sold_courses}`,
        `💰 إجمالي المبيعات: ${money(m.sales_amount)}`,
        "",
        `⚙️ نوع العمولة: ${
          m.commission_type === "percentage"
            ? "نسبة مئوية"
            : "مبلغ ثابت لكل كورس"
        }`,
        `📌 قيمة العمولة: ${
          m.commission_type === "percentage"
            ? `${m.commission_value}%`
            : money(m.commission_value)
        }`,
        `🏆 المستحق: *${money(due)}*`,
        `✅ المدفوع: ${money(m.paid_amount)}`,
        `⏳ المتبقي: *${money(remaining)}*`,
      ].join("\n");
    });

    const report = [
      "🛡️ *DERA3 CYBER*",
      "━━━━━━━━━━━━━━━━━━",
      "📊 *تقرير إدارة المسوقين*",
      `📅 تاريخ التقرير: ${reportDate}`,
      "━━━━━━━━━━━━━━━━━━",
      "",
      "📈 *أولاً: الإحصائيات العامة*",
      "──────────────────",
      `👥 إجمالي المسوقين: ${totals.count}`,
      `🟢 المسوقون النشطون: ${totals.active}`,
      `🔴 المسوقون الموقوفون: ${totals.inactive}`,
      `🎓 إجمالي الكورسات المباعة: ${totals.sold}`,
      `💰 إجمالي المبيعات: ${money(totals.sales)}`,
      `🏆 إجمالي العمولات المستحقة: ${money(totals.due)}`,
      `✅ إجمالي المدفوع: ${money(totals.paid)}`,
      `⏳ إجمالي المتبقي: *${money(totals.remaining)}*`,
      "",
      "━━━━━━━━━━━━━━━━━━",
      "👨‍💻 *ثانياً: تفاصيل المسوقين*",
      "━━━━━━━━━━━━━━━━━━",
      ...marketerReports,
      "",
      "━━━━━━━━━━━━━━━━━━",
      "✅ *انتهى التقرير بنجاح*",
      "🛡️ DERA3 CYBER",
      "🚀 LEARN // BUILD // PROTECT",
      "━━━━━━━━━━━━━━━━━━",
    ].join("\n");

    window.open(
      `https://wa.me/${adminNumber}?text=${encodeURIComponent(report)}`,
      "_blank",
      "noopener,noreferrer"
    );

    showNotice("تم تجهيز تقرير الإدارة بدون سجل النشاط.");
  }

  // كشف حساب المسوق بدون سجل النشاط
  function sendMarketerWhatsApp(marketer: Marketer) {
    const phone = normalizeWhatsAppNumber(marketer.whatsapp);

    if (!phone || phone.length < 10) {
      setError("رقم واتساب المسوق غير صحيح. يرجى مراجعته أولًا.");
      return;
    }

    const due = commission(marketer);
    const remaining = due - marketer.paid_amount;

    const report = [
      `السلام عليكم ${marketer.name} 👋`,
      "",
      "🛡️ *DERA3 CYBER*",
      "━━━━━━━━━━━━━━━━━━",
      "📊 *كشف حساب المسوق*",
      `📅 تاريخ التقرير: ${new Date().toLocaleString("ar-EG")}`,
      "━━━━━━━━━━━━━━━━━━",
      "",
      "👤 *أولاً: بيانات الحساب*",
      "──────────────────",
      `🔹 الاسم: ${marketer.name}`,
      `🆔 كود المسوق: ${marketer.code}`,
      `👨‍💻 اسم المستخدم: ${marketer.username}`,
      `📱 رقم التواصل: ${marketer.whatsapp}`,
      `📅 تاريخ الانضمام: ${formatDate(marketer.created_at)}`,
      `🔘 حالة الحساب: ${marketer.is_active ? "🟢 نشط" : "🔴 موقوف"}`,
      "",
      "📈 *ثانياً: أداء المبيعات*",
      "──────────────────",
      `📚 الكورسات المسموحة: ${marketer.course_quota}`,
      `🎓 الكورسات المباعة: ${marketer.sold_courses}`,
      `💰 إجمالي المبيعات: ${money(marketer.sales_amount)}`,
      "",
      "💵 *ثالثاً: الحسابات المالية*",
      "──────────────────",
      `⚙️ نوع العمولة: ${
        marketer.commission_type === "percentage"
          ? "نسبة مئوية"
          : "مبلغ ثابت لكل كورس"
      }`,
      `📌 قيمة العمولة: ${
        marketer.commission_type === "percentage"
          ? `${marketer.commission_value}%`
          : money(marketer.commission_value)
      }`,
      `🏆 إجمالي العمولة المستحقة: *${money(due)}*`,
      `✅ إجمالي المبلغ المدفوع: ${money(marketer.paid_amount)}`,
      `⏳ المتبقي لك: *${money(remaining)}*`,
      "",
      "━━━━━━━━━━━━━━━━━━",
      "🤝 شكراً لكونك جزءاً من فريق DERA3 CYBER",
      "🚀 LEARN // BUILD // PROTECT",
      "📩 للاستفسارات يرجى التواصل مع الإدارة.",
      "━━━━━━━━━━━━━━━━━━",
    ].join("\n");

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(report)}`,
      "_blank",
      "noopener,noreferrer"
    );

    showNotice(`تم تجهيز كشف حساب ${marketer.name} بدون سجل النشاط.`);
  }

  const navItems: { id: Tab; label: string; icon: string }[] = [
    { id: "home", label: "الرئيسية", icon: "⌂" },
    { id: "create", label: "إنشاء مسوق", icon: "+" },
    { id: "list", label: "بيانات المسوقين", icon: "♙" },
  ];

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#030806] text-white"
    >
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 10%,rgba(0,255,140,.13),transparent 28%),radial-gradient(circle at 85% 80%,rgba(0,190,255,.09),transparent 30%)",
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-[1500px]">
        {/* القائمة الجانبية للابتوب */}
        <aside className="hidden w-[260px] shrink-0 border-l border-emerald-400/10 bg-[#07110d]/90 p-5 lg:block">
          <div className="mb-10 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/30 bg-emerald-400/10 text-xl font-black text-emerald-300">
              D
            </div>
            <div>
              <div className="text-lg font-black">DERA3</div>
              <div className="text-[10px] tracking-[4px] text-emerald-300">
                CYBER
              </div>
            </div>
          </div>

          <div className="mb-3 px-3 text-[10px] font-bold tracking-[2px] text-slate-500">
            MANAGEMENT
          </div>

          <nav className="space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-right text-sm font-bold transition ${
                  tab === item.id
                    ? "border border-emerald-300/20 bg-emerald-400/10 text-emerald-300"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>

          <div className="mt-12 rounded-2xl border border-emerald-400/15 bg-emerald-400/5 p-4">
            <div className="mb-2 text-xs font-bold text-emerald-300">
              SYSTEM STATUS
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Local Storage Active
            </div>
            <div className="mt-3 text-[10px] text-slate-600">
              DERA3 CYBER • ADMIN PANEL
            </div>
          </div>
        </aside>

        <section className="min-w-0 flex-1 px-3 py-5 sm:px-6 lg:px-10 lg:py-8">
          {/* رأس الصفحة */}
          <header className="mb-7 flex flex-col gap-4 border-b border-emerald-400/10 pb-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <div className="mb-2 text-[10px] font-bold tracking-[3px] text-emerald-300">
                DERA3 CYBER / ADMINISTRATION
              </div>
              <h1 className="text-xl font-black sm:text-3xl">
                أهلًا بإدارة المسوقين
              </h1>
              <p className="mt-2 text-xs leading-6 text-slate-400 sm:text-sm">
                مركز التحكم في حسابات المسوقين ومتابعة الأداء والعمولات.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button
                onClick={sendAdminReport}
                className="rounded-xl bg-emerald-400 px-3 py-3 text-xs font-black text-[#041009] transition hover:bg-emerald-300 sm:px-4"
              >
                📊 تقرير الإدارة
              </button>

              <button
                onClick={exportData}
                className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-3 py-3 text-xs font-bold text-emerald-300 sm:px-4"
              >
                ↓ تصدير نسخة
              </button>

              <label className="cursor-pointer rounded-xl border border-sky-400/20 bg-sky-400/5 px-3 py-3 text-center text-xs font-bold text-sky-300 sm:px-4">
                ↑ استيراد نسخة
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={importData}
                  className="hidden"
                />
              </label>
            </div>
          </header>

          {/* قائمة التنقل للموبايل */}
          <div className="mb-6 grid grid-cols-3 gap-2 lg:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-xl border px-2 py-3 text-[11px] font-bold transition sm:text-xs ${
                  tab === item.id
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-white/10 bg-white/[0.03] text-slate-400"
                }`}
              >
                <span className="mb-1 block text-lg">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>

          {notice && (
            <div className="mb-5 break-words rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
              {notice}
            </div>
          )}

          {error && (
            <div className="mb-5 break-words rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {!storageReady ? (
            <div className="rounded-2xl border border-white/10 bg-[#09130e] p-12 text-center text-emerald-300">
              جاري تحميل البيانات...
            </div>
          ) : (
            <>
              {/* الرئيسية */}
              {tab === "home" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <Stat title="إجمالي المسوقين" value={totals.count} icon="♙" />
                    <Stat title="المسوقون النشطون" value={totals.active} icon="✓" />
                    <Stat title="الكورسات المباعة" value={totals.sold} icon="▤" />
                    <Stat title="إجمالي المبيعات" value={money(totals.sales)} icon="↗" />
                  </div>

                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                    <Stat title="العمولات المستحقة" value={money(totals.due)} icon="◇" />
                    <Stat title="إجمالي المدفوع" value={money(totals.paid)} icon="↑" />
                    <Stat title="الحسابات الموقوفة" value={totals.inactive} icon="Ⅱ" />
                  </div>

                  <div className="grid gap-4 xl:grid-cols-2">
                    <ActionCard
                      icon="+"
                      title="إنشاء حساب جديد"
                      description="إضافة مسوق جديد وتسجيل بيانات التواصل الخاصة به."
                      onClick={() => setTab("create")}
                    />
                    <ActionCard
                      icon="♙"
                      title="عرض بيانات المسوقين"
                      description="متابعة المبيعات والعمولات وإدارة الحسابات."
                      onClick={() => setTab("list")}
                    />
                  </div>

                  {/* سجل النشاط المستقل */}
                  <div className="rounded-2xl border border-emerald-400/15 bg-[#09130e] p-4 sm:p-5">
                    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="font-black">📝 سجل النشاط</div>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          سجل مستقل للعمليات الإدارية، لا يدخل في تقارير واتساب.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={clearAllActivities}
                        disabled={activities.length === 0}
                        className="rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-xs font-black text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        🗑️ مسح سجل النشاط فقط
                      </button>
                    </div>

                    {activities.length === 0 ? (
                      <p className="rounded-xl border border-white/5 bg-white/[0.02] p-5 text-center text-sm text-slate-500">
                        لا توجد عمليات مسجلة حاليًا.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {activities.slice(0, 10).map((a) => (
                          <div
                            key={a.id}
                            className="rounded-xl border border-white/5 bg-white/[0.02] p-3"
                          >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:flex-wrap">
                              <span className="text-xs font-bold text-emerald-300">
                                {a.marketer_name} — {a.action}
                              </span>
                              <span className="text-[10px] text-slate-600">
                                {formatDate(a.created_at)}
                              </span>
                            </div>
                            <p className="mt-2 break-words text-xs leading-6 text-slate-400">
                              {a.details}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 border-t border-white/5 pt-3 text-[11px] text-slate-600">
                      عدد العمليات المسجلة: {activities.length}
                    </div>
                  </div>
                </div>
              )}

              {/* إنشاء مسوق */}
              {tab === "create" && (
                <div className="mx-auto max-w-3xl">
                  <div className="mb-5">
                    <div className="text-[10px] font-bold tracking-[3px] text-emerald-300">
                      ACCOUNT CONFIGURATION
                    </div>
                    <h2 className="mt-2 text-2xl font-black">
                      إنشاء حساب مسوق جديد
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      أدخل بيانات المسوق ووسيلة التواصل الخاصة به.
                    </p>
                  </div>

                  <form
                    onSubmit={createMarketer}
                    className="rounded-2xl border border-emerald-400/20 bg-[#09130e] p-4 sm:p-8"
                  >
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field label="اسم المسوق">
                        <input
                          required
                          value={form.name}
                          onChange={(e) =>
                            setForm({ ...form, name: e.target.value })
                          }
                          placeholder="مثال: أحمد محمد"
                          className={inputClass}
                        />
                      </Field>

                      <Field label="اسم المستخدم">
                        <input
                          required
                          value={form.username}
                          onChange={(e) =>
                            setForm({ ...form, username: e.target.value })
                          }
                          placeholder="مثال: ahmed25"
                          className={inputClass}
                        />
                      </Field>

                      <Field label="معرف المسوق">
                        <input
                          required
                          value={form.code}
                          onChange={(e) =>
                            setForm({ ...form, code: e.target.value })
                          }
                          placeholder="DERA3-M01"
                          className={inputClass}
                        />
                      </Field>

                      <Field label="رقم واتساب المسوق">
                        <input
                          required
                          type="tel"
                          value={form.whatsapp}
                          onChange={(e) =>
                            setForm({ ...form, whatsapp: e.target.value })
                          }
                          placeholder="مثال: 01012345678"
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <button
                      type="submit"
                      disabled={creating}
                      className="mt-7 w-full rounded-xl bg-emerald-400 px-6 py-4 font-black text-[#041009] transition hover:bg-emerald-300 disabled:opacity-50"
                    >
                      {creating
                        ? "جاري إنشاء المسوق..."
                        : "إنشاء حساب المسوق"}
                    </button>
                  </form>
                </div>
              )}

              {/* قائمة المسوقين */}
              {tab === "list" && (
                <div className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-2xl font-black">
                        بيانات المسوقين
                      </h2>
                      <p className="mt-2 text-xs text-slate-500">
                        متابعة الحسابات والمبيعات والعمولات.
                      </p>
                    </div>

                    <button
                      onClick={() => setTab("create")}
                      className="rounded-xl bg-emerald-400 px-4 py-3 text-sm font-black text-[#041009]"
                    >
                      + إضافة مسوق
                    </button>
                  </div>

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو اسم المستخدم أو المعرف أو الواتساب..."
                    className={inputClass}
                  />

                  <div className="grid min-w-0 gap-5 xl:grid-cols-[.85fr_1.4fr]">
                    {/* بطاقات المسوقين */}
                    <div className="min-w-0 space-y-3">
                      <div className="text-xs font-bold text-slate-500">
                        قائمة المسوقين ({filtered.length})
                      </div>

                      {filtered.map((m) => (
                        <div
                          key={m.id}
                          className={`min-w-0 rounded-2xl border p-4 transition ${
                            selectedId === m.id
                              ? "border-emerald-400/40 bg-emerald-400/[0.08]"
                              : "border-white/10 bg-[#09130e]"
                          }`}
                        >
                          <button
                            onClick={() => setSelectedId(m.id)}
                            className="w-full text-right"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="break-words font-bold">
                                  {m.name}
                                </div>
                                <div className="mt-1 break-all text-xs text-slate-500">
                                  @{m.username}
                                </div>
                              </div>

                              <span
                                className={`shrink-0 rounded-full px-3 py-1 text-[10px] ${
                                  m.is_active
                                    ? "bg-emerald-400/10 text-emerald-300"
                                    : "bg-red-400/10 text-red-300"
                                }`}
                              >
                                {m.is_active ? "نشط" : "موقوف"}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-3 text-xs text-slate-500">
                              <span>المباع: {m.sold_courses}</span>
                              <span>{money(m.sales_amount)}</span>
                            </div>
                          </button>

                          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/5 pt-3">
                            <button
                              type="button"
                              onClick={() => sendMarketerWhatsApp(m)}
                              className="rounded-xl border border-green-400/20 bg-green-500/10 px-2 py-3 text-xs font-black text-green-400 transition hover:bg-green-500/20"
                            >
                              ◉ واتساب
                            </button>

                            <button
                              type="button"
                              onClick={() => resetMarketerRecord(m)}
                              className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-2 py-3 text-xs font-black text-amber-300 transition hover:bg-amber-500/20"
                            >
                              ↻ تصفير السجل
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteMarketer(m)}
                              className="col-span-2 rounded-xl border border-red-400/20 bg-red-500/10 px-2 py-3 text-xs font-black text-red-400 transition hover:bg-red-500/20"
                            >
                              ✕ حذف المسوق
                            </button>
                          </div>
                        </div>
                      ))}

                      {filtered.length === 0 && (
                        <div className="rounded-2xl border border-white/10 bg-[#09130e] p-8 text-center text-sm text-slate-500">
                          لا توجد نتائج.
                        </div>
                      )}
                    </div>

                    {/* تفاصيل المسوق */}
                    <div className="min-w-0">
                      {!selected ? (
                        <div className="flex min-h-[350px] items-center justify-center rounded-2xl border border-dashed border-emerald-400/20 bg-[#09130e]/60 p-8 text-center text-slate-500">
                          اختر مسوقًا من القائمة لعرض بياناته وتعديلها.
                        </div>
                      ) : (
                        <div className="min-w-0 space-y-5 rounded-2xl border border-emerald-400/20 bg-[#09130e] p-4 sm:p-6">
                          <div className="border-b border-white/10 pb-5">
                            <div className="text-[10px] font-bold tracking-[2px] text-emerald-300">
                              MARKETER PROFILE
                            </div>
                            <h3 className="mt-2 break-words text-xl font-black">
                              {selected.name}
                            </h3>
                            <p className="mt-1 break-all text-xs text-slate-500">
                              @{selected.username} • {selected.code}
                            </p>
                            <p className="mt-2 break-all text-xs text-slate-400">
                              واتساب: {selected.whatsapp}
                            </p>

                            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <button
                                onClick={() =>
                                  sendMarketerWhatsApp(selected)
                                }
                                className="rounded-xl bg-green-500/10 px-3 py-3 text-xs font-black text-green-400"
                              >
                                ◉ إرسال كشف الحساب واتساب
                              </button>

                              <button
                                onClick={() =>
                                  resetMarketerRecord(selected)
                                }
                                className="rounded-xl bg-amber-500/10 px-3 py-3 text-xs font-black text-amber-300"
                              >
                                ↻ تصفير سجل المسوق
                              </button>

                              <button
                                onClick={() => deleteMarketer(selected)}
                                className="rounded-xl bg-red-500/10 px-3 py-3 text-xs font-black text-red-400 sm:col-span-2"
                              >
                                ✕ حذف حساب المسوق
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <MiniStat
                              label="العمولة المستحقة"
                              value={money(commission(selected))}
                            />
                            <MiniStat
                              label="المتبقي للدفع"
                              value={money(
                                commission(selected) - selected.paid_amount
                              )}
                            />
                          </div>

                          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                            <Field label="رقم واتساب المسوق">
                              <input
                                type="tel"
                                value={selected.whatsapp}
                                onChange={(e) =>
                                  updateSelected({
                                    whatsapp: e.target.value,
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>

                            <Field label="الكورسات المسموحة">
                              <input
                                type="number"
                                min="0"
                                value={selected.course_quota}
                                onChange={(e) =>
                                  updateSelected({
                                    course_quota: Math.max(
                                      0,
                                      Number(e.target.value)
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>

                            <Field label="الكورسات المباعة">
                              <input
                                type="number"
                                min="0"
                                value={selected.sold_courses}
                                onChange={(e) =>
                                  updateSelected({
                                    sold_courses: Math.max(
                                      0,
                                      Number(e.target.value)
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>

                            <Field label="إجمالي المبيعات بالجنيه">
                              <input
                                type="number"
                                min="0"
                                value={selected.sales_amount}
                                onChange={(e) =>
                                  updateSelected({
                                    sales_amount: Math.max(
                                      0,
                                      Number(e.target.value)
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>

                            <Field label="نوع العمولة">
                              <select
                                value={selected.commission_type}
                                onChange={(e) =>
                                  updateSelected({
                                    commission_type: e.target.value as
                                      | "percentage"
                                      | "fixed",
                                  })
                                }
                                className={inputClass}
                              >
                                <option value="percentage">
                                  نسبة مئوية
                                </option>
                                <option value="fixed">
                                  مبلغ ثابت لكل كورس
                                </option>
                              </select>
                            </Field>

                            <Field label="قيمة العمولة">
                              <input
                                type="number"
                                min="0"
                                max={
                                  selected.commission_type === "percentage"
                                    ? 100
                                    : undefined
                                }
                                value={selected.commission_value}
                                onChange={(e) =>
                                  updateSelected({
                                    commission_value: Math.max(
                                      0,
                                      Number(e.target.value)
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>

                            <Field label="المبالغ المدفوعة">
                              <input
                                type="number"
                                min="0"
                                value={selected.paid_amount}
                                onChange={(e) =>
                                  updateSelected({
                                    paid_amount: Math.max(
                                      0,
                                      Number(e.target.value)
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </Field>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                            <div>
                              <div className="text-sm font-bold">
                                حالة الحساب
                              </div>
                              <div className="mt-1 text-xs text-slate-500">
                                تفعيل أو إيقاف المسوق
                              </div>
                            </div>

                            <button
                              onClick={() =>
                                updateSelected({
                                  is_active: !selected.is_active,
                                })
                              }
                              className={`rounded-xl px-4 py-3 text-xs font-black ${
                                selected.is_active
                                  ? "border border-red-400/20 bg-red-400/10 text-red-300"
                                  : "bg-emerald-400 text-[#041009]"
                              }`}
                            >
                              {selected.is_active
                                ? "إيقاف الحساب"
                                : "تفعيل الحساب"}
                            </button>
                          </div>

                          <button
                            onClick={saveSelected}
                            className="w-full rounded-xl bg-emerald-400 px-5 py-4 font-black text-[#041009] transition hover:bg-emerald-300"
                          >
                            حفظ البيانات الآن
                          </button>

                          <p className="text-xs leading-6 text-slate-500">
                            يتم حفظ التعديلات تلقائيًا وتسجيلها في سجل النشاط.
                            مسح سجل النشاط لا يؤثر على بيانات الحساب.
                          </p>

                          {/* سجل نشاط المسوق - للعرض فقط */}
                          <div className="border-t border-white/10 pt-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-sm font-bold">
                                سجل نشاط هذا المسوق
                              </h4>
                              <span className="text-[10px] text-slate-500">
                                {activities.filter(
                                  (a) => a.marketer_id === selected.id
                                ).length}{" "}
                                عملية
                              </span>
                            </div>

                            <div className="space-y-3">
                              {activities
                                .filter((a) => a.marketer_id === selected.id)
                                .slice(0, 15)
                                .map((a) => (
                                  <div
                                    key={a.id}
                                    className="rounded-xl border border-white/5 bg-white/[0.02] p-3"
                                  >
                                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:flex-wrap">
                                      <span className="text-xs font-bold text-emerald-300">
                                        {a.action}
                                      </span>
                                      <span className="text-[10px] text-slate-600">
                                        {formatDate(a.created_at)}
                                      </span>
                                    </div>
                                    <p className="mt-2 break-words text-xs leading-6 text-slate-400">
                                      {a.details}
                                    </p>
                                  </div>
                                ))}

                              {activities.filter(
                                (a) => a.marketer_id === selected.id
                              ).length === 0 && (
                                <p className="text-xs text-slate-500">
                                  لا يوجد نشاط مسجل لهذا المسوق.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          <footer className="mt-12 border-t border-white/5 py-5 text-center text-[10px] tracking-[2px] text-slate-600">
            DERA3 CYBER • LEARN // BUILD // PROTECT
          </footer>
        </section>
      </div>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-bold text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}

function Stat({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-emerald-400/15 bg-[#09130e] p-3 transition hover:border-emerald-400/30 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold leading-5 text-slate-400 sm:text-xs">
          {title}
        </span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-lg text-emerald-300 sm:h-10 sm:w-10 sm:text-xl">
          {icon}
        </span>
      </div>
      <div className="break-words text-lg font-black text-white sm:text-2xl">
        {value}
      </div>
    </div>
  );
}

function ActionCard({
  icon,
  title,
  description,
  onClick,
}: {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-xl border border-white/10 bg-[#09130e] p-5 text-right transition hover:border-emerald-400/30 hover:bg-emerald-400/[0.05]"
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-2xl font-black text-emerald-300">
        {icon}
      </div>
      <div className="font-black">{title}</div>
      <p className="mt-2 text-xs leading-6 text-slate-500">
        {description}
      </p>
    </button>
  );
}

function MiniStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.025] p-4">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-2 break-words text-lg font-black text-emerald-300">
        {value}
      </div>
    </div>
  );
}
