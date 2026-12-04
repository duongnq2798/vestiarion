"use server";

import "server-only";

import { authorize } from "@/lib/auth/authorize";
import { revalidateOrgPages } from "@/lib/auth/revalidate";
import { inOrg } from "@/lib/dal/scope";
import { changeWalrusRecords, WalrusRecordsError } from "@/lib/walrus/setting";
import { walrusSettingsFromEnv } from "@/lib/walrus/settings";

/**
 * Turns bill records on Walrus on or off, from Settings (docs/superpowers/specs/2026-12-04-walrus-records-design.md WR4):
 * an owner's alone, as the payee lock is, since what it writes is public. Turning it on needs the deployment's Morse
 * publication; off is always allowed. The library writes the signed entry.
 */

export interface WalrusRecordsActionResult {
  ok: boolean;
  message: string;
}

export async function setWalrusRecordsAction(_previous: WalrusRecordsActionResult, formData: FormData): Promise<WalrusRecordsActionResult> {
  const auth = await authorize(formData.get("orgSlug"), "approval.policy");
  if (!auth.ok) return { ok: false, message: auth.message };
  const on = formData.get("on") === "true";
  if (on && !walrusSettingsFromEnv()) return { ok: false, message: "Records on Walrus are not set up on this deployment." };
  return inOrg(auth, async () => {
    try {
      const { to } = await changeWalrusRecords({ actorId: auth.user.id, on });
      revalidateOrgPages();
      return {
        ok: true,
        message: to
          ? "Records on Walrus are on: bills added from now on get a public invoice record, and a receipt once paid."
          : "Records on Walrus are off. Records already stored stay on Walrus until they expire.",
      };
    } catch (error) {
      if (error instanceof WalrusRecordsError) return { ok: false, message: error.message };
      console.error("walrus records change failed", error instanceof Error ? error.message : "unknown error");
      return { ok: false, message: "That did not work. Try again in a moment." };
    }
  });
}
