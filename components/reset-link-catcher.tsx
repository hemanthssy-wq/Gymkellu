"use client";

import { useEffect } from "react";

/**
 * Supabase sends a reset link to the home page when the callback address isn't on its
 * list of redirect URLs. That ends up on the login page, so pass it on from here.
 */
export function ResetLinkCatcher() {
  useEffect(() => {
    const { hash } = window.location;
    if (/[#&](type=recovery|error_code=)/.test(hash)) window.location.replace(`/auth/callback${hash}`);
  }, []);
  return null;
}
