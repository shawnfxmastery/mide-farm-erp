"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

export default function SetupPasswordPage() {
  const client = useMemo(() => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }), []);
  const [status, setStatus] = useState<"checking" | "ready" | "done" | "error">("checking");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function checkInvitation() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const type = hash.get("type");
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if ((type !== "invite" && type !== "recovery") || !accessToken || !refreshToken) {
        setMessage("This invitation is missing or expired. Ask the farm administrator for a new link.");
        setStatus("error");
        return;
      }
      const { error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      window.history.replaceState(null, "", window.location.pathname);
      if (error) { setMessage("This invitation is invalid or expired. Ask the farm administrator for a new link."); setStatus("error"); return; }
      setStatus("ready");
    }
    void checkInvitation();
  }, [client]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8 || password !== confirm) { setMessage("Use at least 8 characters and make sure both passwords match."); return; }
    setSaving(true);
    setMessage("");
    const { error } = await client.auth.updateUser({ password });
    setSaving(false);
    if (error) { setMessage(error.message); return; }
    await client.auth.signOut({ scope: "local" });
    setPassword(""); setConfirm(""); setStatus("done");
  }

  return <main className="flex min-h-screen items-center justify-center bg-emerald-50 p-4"><div className="w-full max-w-md rounded-3xl border border-emerald-100 bg-white p-8 shadow-lg"><p className="text-sm font-bold uppercase tracking-widest text-emerald-700">Mide Farm</p><h1 className="mt-3 text-3xl font-bold text-slate-900">Set your password</h1>
    {status === "checking" && <p className="mt-5 text-slate-600">Checking your invitation...</p>}
    {status === "error" && <p role="alert" className="mt-5 text-red-700">{message}</p>}
    {status === "done" && <div className="mt-5 space-y-4"><p className="text-slate-700">Your password has been set. You can now sign in.</p><Link href="/login" className="inline-block rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white">Go to sign in</Link></div>}
    {status === "ready" && <form onSubmit={save} className="mt-6 space-y-4"><label className="block text-sm font-semibold text-slate-700">New password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3" /></label><label className="block text-sm font-semibold text-slate-700">Confirm password<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3" /></label>{message && <p role="alert" className="text-sm text-red-700">{message}</p>}<button disabled={saving} className="w-full rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : "Set password"}</button></form>}
  </div></main>;
}
