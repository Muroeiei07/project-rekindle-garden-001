import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { z } from "zod";

import { LanguageSwitcher } from "@/components/app/language-switcher";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: tr("เข้าสู่ระบบ | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("เข้าสู่ระบบด้วย Google เพื่อบันทึกกิจวัตรและดูสถิติพัฒนาการของคุณ") },
      { property: "og:title", content: tr("เข้าสู่ระบบ | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("เข้าสู่ระบบด้วย Google เพื่อบันทึกกิจวัตรและดูสถิติพัฒนาการของคุณ") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const safePath = (p?: string) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/dashboard");

const GOOGLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

function AuthPage() {
  useLanguage();
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (redirect) sessionStorage.setItem("post-auth-redirect", safePath(redirect));
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        const dest = safePath(sessionStorage.getItem("post-auth-redirect") ?? redirect);
        sessionStorage.removeItem("post-auth-redirect");
        navigate({ to: dest, replace: true });
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        const dest = safePath(sessionStorage.getItem("post-auth-redirect") ?? redirect);
        sessionStorage.removeItem("post-auth-redirect");
        navigate({ to: dest, replace: true });
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [redirect, navigate]);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (result.error) {
      setError(tr("เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง"));
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    const dest = safePath(sessionStorage.getItem("post-auth-redirect") ?? redirect);
    sessionStorage.removeItem("post-auth-redirect");
    navigate({ to: dest, replace: true });
  };

  return (
    <div className="relative bg-hero-glow flex min-h-screen items-center justify-center px-4">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <div className="surface-card w-full max-w-sm p-8 text-center animate-rise">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary font-display text-lg font-bold text-primary-foreground">L</span>
        <h1 className="mt-5 text-2xl font-semibold">{tr("ยินดีต้อนรับกลับมา", [])}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("เข้าสู่ระบบเพื่อซิงก์ข้อมูลกิจวัตรของคุณระหว่างมือถือและคอมพิวเตอร์", [])}</p>
        <Button variant="outline"
          type="button"
          onClick={signIn}
          disabled={busy}
          className="google-btn mt-7 inline-flex h-10 w-full items-center justify-center rounded-full disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-[18px] animate-spin" /> : <span aria-hidden="true" className="size-[18px]" dangerouslySetInnerHTML={{ __html: GOOGLE_SVG }} />}
          <span>{tr("ดำเนินการต่อด้วย Google", [])}</span>
        </Button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{tr(error)}</p>}
        <p className="mt-6 text-xs text-muted-foreground">{tr("ข้อมูลของคุณถูกแยกเก็บอย่างปลอดภัย มีเพียงคุณที่เข้าถึงได้", [])}</p>
      </div>
    </div>
  );
}
