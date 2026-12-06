"use client";

import { useRouter } from "next/navigation";
import { useWait } from "./WaitOverlay";
import { useCallback, useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { useToast } from "./Toast";
import { useSessionUser } from "./useSessionUser";

/** Signed-in user + their profile row (name, phone, role). */
export function useProfile() {
  const { user, loading } = useSessionUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    getBrowserClient()
      ?.from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => !cancelled && setProfile(data));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const displayName = profile?.full_name?.trim() || (user?.user_metadata?.full_name as string | undefined) || user?.email?.split("@")[0] || "";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return { user, profile, setProfile, loading, displayName, initials, isAdmin: profile?.role === "admin" };
}

/** Signs out, returns to the home page and confirms it (Nielsen #1). */
export function useSignOut() {
  const router = useRouter();
  const toast = useToast();
  const { t } = useLocale();
  const wait = useWait();
  return useCallback(async () => {
    wait.start("signout");
    await getBrowserClient()?.auth.signOut();
    toast({ title: t("nav.signedOut") });
    if (window.location.pathname === "/") wait.stop();
    else wait.stopOnNavigate();
    router.push("/");
    router.refresh();
  }, [router, toast, t, wait]);
}
