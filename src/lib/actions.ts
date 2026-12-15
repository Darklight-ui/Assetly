"use server";

import { signOut } from "@/lib/auth";

/** Server action used by the dashboard sidebar sign-out form. */
export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
