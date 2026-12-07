"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import LoginCard, { BASE_CSS } from "@/components/landing/LoginCard";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const first = useRef(true);
  // Redirect only visitors who arrive already signed in, so the sign-in animation can finish.
  useEffect(() => {
    if (loading) return;
    if (first.current && user) router.replace("/dashboard");
    first.current = false;
  }, [loading, user, router]);
  return (
    <main className="btl-landing" data-no-contrast style={{ display: "grid", alignItems: "center", padding: 20 }}>
      <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />
      <LoginCard />
    </main>
  );
}
