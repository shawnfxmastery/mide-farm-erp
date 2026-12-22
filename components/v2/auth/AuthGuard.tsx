"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { isSupervisorRoute } from "@/lib/supervisorRoutes";

export default function AuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorizedPath, setAuthorizedPath] = useState("");

  useEffect(() => {
    async function checkUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      if (error || !profile) { await supabase.auth.signOut(); router.replace("/login"); return; }
      if (profile.role === "supervisor" && !isSupervisorRoute(pathname)) {
        router.replace("/dashboard-v2/supervisor");
        return;
      }

      setAuthorizedPath(pathname);
    }

    checkUser();
  }, [router, pathname]);

  if (authorizedPath !== pathname) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-green-600 border-t-transparent" />
          <p className="text-slate-500">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
