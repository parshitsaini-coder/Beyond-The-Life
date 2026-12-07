"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import LoginCard, { BASE_CSS } from "@/components/landing/LoginCard";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && user) router.replace("/dashboard"); }, [loading, user, router]);
  return (
    <main className="btl-landing" data-no-contrast style={{ display: "grid", alignItems: "center", padding: 20 }}>
      <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />
      <LoginCard />
    </main>
  );
}
