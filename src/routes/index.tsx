import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, FileText, Flame, LineChart, ShieldCheck, Target } from "lucide-react";

import heroImg from "@/assets/hero-heatmap.jpg";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: tr("MY LIFE TRACKER PRO — ติดตามกิจวัตรและวิเคราะห์การพัฒนาตัวเอง") },
      { name: "description", content: tr("บันทึกกิจวัตรทุกวัน ดูคะแนน ปฏิทิน Heatmap รายงานรายเดือนและรายปี จากข้อมูลจริงของคุณ") },
      { property: "og:title", content: "MY LIFE TRACKER PRO" },
      { property: "og:description", content: tr("บันทึกกิจวัตรทุกวัน ดูคะแนน ปฏิทิน Heatmap รายงานรายเดือนและรายปี จากข้อมูลจริงของคุณ") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: CalendarDays, title: "บันทึกประจำวัน", text: "เช็กลิสต์ เปอร์เซ็นต์ ตัวเลข ระยะเวลา หรือจำนวนครั้ง เพิ่มกิจวัตรได้ไม่จำกัด" },
  { icon: Flame, title: "คะแนนและ Streak", text: "คะแนน 0–100 ถ่วงน้ำหนักตามหมวด วันที่ไม่บันทึกไม่ถูกนับเป็นความล้มเหลว" },
  { icon: BarChart3, title: "สถิติและกราฟ", text: "เส้นแนวโน้ม แท่ง โดนัท เรดาร์ เปรียบเทียบรายสัปดาห์และรายเดือน" },
  { icon: FileText, title: "รายงานรายเดือน", text: "สรุปทั้งเดือน เทียบเดือนก่อน พร้อมพิมพ์หรือบันทึกเป็น PDF" },
  { icon: Target, title: "เป้าหมาย", text: "ตั้งเป้ารายวันถึงรายปี ติดตามความคืบหน้าและเก็บประวัติความสำเร็จ" },
  { icon: ShieldCheck, title: "ข้อมูลปลอดภัย", text: "ซิงก์ทุกอุปกรณ์ สำรองข้อมูล ส่งออก CSV / Excel และนำเข้าย้อนหลังได้" },
];

function Landing() {
  useLanguage();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const cta = signedIn ? { to: "/dashboard", label: tr("ไปที่ Dashboard") } : { to: "/auth", label: tr("เริ่มใช้งานฟรี") };

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">L</span>
          <span className="font-display text-sm font-semibold tracking-wide">MY LIFE TRACKER <span className="text-brand-strong">PRO</span></span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher /><ThemeToggle />
          <Button asChild variant={signedIn ? "default" : "outline"} size="sm">
            <Link to={cta.to}>{signedIn ? tr("เปิดแอป") : tr("เข้าสู่ระบบ")}</Link>
          </Button>
        </div>
      </header>

      <section className="bg-hero-glow">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:grid-cols-2 md:pt-16">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
              <LineChart className="size-3.5 text-brand-strong" /> {tr("Personal Habit Tracker & Self Improvement Analytics", [])}</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.15] md:text-5xl">
              {tr("เห็นพัฒนาการของตัวเอง", [])}<br />
              <span className="text-brand-strong">{tr("ทีละวัน ทีละเดือน ทีละปี", [])}</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-muted-foreground">
              {tr("บันทึกกิจวัตรทุกวัน แล้วให้ตัวเลขจริงบอกว่าคุณดีขึ้นตรงไหน และควรปรับอะไรต่อ", [])}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to={cta.to}>{cta.label}</Link>
              </Button>
            </div>
          </div>
          <div className="animate-rise">
            <img
              src={heroImg}
              alt={tr("ปฏิทิน Heatmap แสดงระดับความสำเร็จของกิจวัตรแต่ละวัน")}
              className="aspect-[4/3] w-full rounded-3xl border object-cover shadow-lift"
              width={1280}
              height={960}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-semibold">{tr("ทุกอย่างที่ต้องใช้เพื่อพัฒนาตัวเองระยะยาว", [])}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={tr(f.title)} className="surface-card p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                <f.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{tr(f.text)}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t py-8 text-center text-xs text-muted-foreground">MY LIFE TRACKER PRO</footer>
    </div>
  );
}
