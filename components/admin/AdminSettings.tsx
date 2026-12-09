"use client";

import { Eye, EyeOff, KeyRound, Loader2, Save, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { requireBrowserClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { useToast } from "../Toast";
import { useWait } from "../WaitOverlay";
import { PageHeader, btn, card, labelCls } from "./ui";

/** The signed-in admin's own details: name, phone and password. */
export function AdminSettings({ profile, email }: { profile: Profile; email: string }) {
  return (
    <>
      <PageHeader title="Settings" description="Your own admin account: the name shown in the portal, your phone number and your password." />
      <div className="flex max-w-[720px] flex-col gap-6">
        <ProfileCard profile={profile} email={email} />
        <PasswordCard email={email} />
      </div>
    </>
  );
}

function SectionTitle({ icon: Icon, title, text }: { icon: typeof UserRound; title: string; text: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] text-brand">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <h2 className="m-0 text-xl">{title}</h2>
        <p className="m-0 mt-1 text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}

function ProfileCard({ profile, email }: { profile: Profile; email: string }) {
  const router = useRouter();
  const toast = useToast();
  const wait = useWait();
  const [saved, setSaved] = useState({ name: profile.full_name ?? "", phone: profile.phone ?? "" });
  const [name, setName] = useState(saved.name);
  const [phone, setPhone] = useState(saved.phone);
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== saved.name || phone.trim() !== saved.phone;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = requireBrowserClient();
    setBusy(true);
    wait.start({ title: "Saving your details…", steps: ["Updating your profile"] });
    const next = { name: name.trim(), phone: phone.trim() };
    const { error } = await supabase.from("profiles").update({ full_name: next.name, phone: next.phone || null }).eq("id", profile.id);
    if (!error) await supabase.auth.updateUser({ data: { full_name: next.name, phone: next.phone } });
    wait.stop();
    setBusy(false);
    if (error) return toast({ title: "Couldn't save your details", description: error.message, variant: "error" });
    setSaved(next);
    toast({ title: "Details saved" });
    router.refresh(); // updates the name in the sidebar
  };

  return (
    <form onSubmit={submit} className={`${card} p-6`}>
      <SectionTitle icon={UserRound} title="Your details" text="Your name appears in the admin sidebar." />
      <label className={labelCls} htmlFor="s-name">Full name</label>
      <input id="s-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <label className={labelCls} htmlFor="s-phone">Phone / WhatsApp <span className="font-normal text-muted">(optional)</span></label>
      <input id="s-phone" type="tel" dir="ltr" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+92 300 1234567" />
      <label className={labelCls} htmlFor="s-email">Email (used to sign in)</label>
      <input id="s-email" type="email" value={email} readOnly disabled aria-describedby="s-email-hint" />
      <p id="s-email-hint" className="m-0 mt-1.5 text-sm text-muted">Your sign-in email can&apos;t be changed here.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {dirty ? (
          <button type="button" className={btn.ghost} onClick={() => { setName(saved.name); setPhone(saved.phone); }} disabled={busy}>
            Undo changes
          </button>
        ) : null}
        <button type="submit" className={btn.primary} disabled={busy || !dirty}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save details
        </button>
      </div>
    </form>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, describedBy }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; describedBy?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-describedby={describedBy}
        style={{ paddingRight: 52 }}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-transparent p-0 text-muted hover:text-brand"
      >
        {show ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
      </button>
    </div>
  );
}

function PasswordCard({ email }: { email: string }) {
  const toast = useToast();
  const wait = useWait();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tooShort = next.length > 0 && next.length < 8;
  const mismatch = confirm.length > 0 && confirm !== next;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next.length < 8) return setError("Your new password needs at least 8 characters.");
    if (next !== confirm) return setError("The two new passwords don't match.");
    if (next === current) return setError("Choose a new password that's different from your current one.");
    const supabase = requireBrowserClient();
    setBusy(true);
    wait.start({ title: "Changing your password…", steps: ["Checking your current password", "Saving your new password"] });
    // Confirm it's really this admin before changing the password.
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) {
      wait.stop();
      setBusy(false);
      return setError("Your current password isn't right. Please try again.");
    }
    const { error: err } = await supabase.auth.updateUser({ password: next });
    wait.stop();
    setBusy(false);
    if (err) return setError(err.message || "Couldn't change your password. Please try again.");
    setCurrent("");
    setNext("");
    setConfirm("");
    toast({ title: "Password changed", description: "Use your new password next time you sign in." });
  };

  return (
    <form onSubmit={submit} className={`${card} p-6`}>
      <SectionTitle icon={KeyRound} title="Change password" text="Enter your current password first, then choose a new one." />
      <label className={labelCls} htmlFor="s-cur">Current password</label>
      <PasswordInput id="s-cur" value={current} onChange={setCurrent} autoComplete="current-password" />
      <label className={labelCls} htmlFor="s-new">New password</label>
      <PasswordInput id="s-new" value={next} onChange={setNext} autoComplete="new-password" describedBy="s-new-hint" />
      <p id="s-new-hint" className={`m-0 mt-1.5 text-sm ${tooShort ? "text-[var(--danger)]" : "text-muted"}`}>At least 8 characters.</p>
      <label className={labelCls} htmlFor="s-confirm">Type the new password again</label>
      <PasswordInput id="s-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" describedBy={mismatch ? "s-confirm-hint" : undefined} />
      {mismatch ? (
        <p id="s-confirm-hint" className="m-0 mt-1.5 text-sm text-[var(--danger)]">The passwords don&apos;t match yet.</p>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 mt-4 rounded-xl border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end">
        <button type="submit" className={btn.primary} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Change password
        </button>
      </div>
    </form>
  );
}
