"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function PhoneTestSignup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function signup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/login` } });
    setPassword(""); setBusy(false);
    setMessage(error ? "Unable to create the test account. Please try again." : "Check your email for a verification link. After verifying, let us know the email address you used so we can authorize your test account.");
  }
  return <main className="mx-auto max-w-lg space-y-5 p-6"><h1 className="text-2xl font-bold">Mide Farm notification test</h1><p className="text-sm text-slate-600">This is a separate test account. Use a new password, not your real farm password.</p><form onSubmit={signup} className="space-y-4 rounded-2xl border bg-white p-6"><label className="block text-sm font-semibold">Email<input className="mt-1 w-full rounded-lg border p-3" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="block text-sm font-semibold">New test password<input className="mt-1 w-full rounded-lg border p-3" type="password" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} /></label><button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Creating…" : "Create test account"}</button></form>{message && <p role="status" className="text-sm text-slate-600">{message}</p>}</main>;
}
