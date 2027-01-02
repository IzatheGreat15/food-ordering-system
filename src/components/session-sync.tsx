"use client";

import { useEffect } from "react";
import { setUser } from "@/lib/mock-store";

/** Copies the signed-in Facebook user into the mock store until a real database replaces it. */
export function SessionSync({ user }: { user: { id: string; name: string } }) {
  useEffect(() => {
    setUser(user);
  }, [user.id, user.name]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
