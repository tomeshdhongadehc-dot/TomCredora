import type { Metadata } from "next";
import { ConfirmEmailPage } from "@/components/account/ConfirmEmailPage";
import { noIndexMeta } from "@/lib/seo";

export const metadata: Metadata = noIndexMeta("Confirm your email");

export default function ConfirmEmail() {
  return <ConfirmEmailPage />;
}
