import type { Metadata } from "next";
import PaymentPage from "@/components/pay/PaymentPage";
import { SiteProvider } from "@/lib/site";

export const metadata: Metadata = { title: "Payment — MAARIF MUN", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function Pay() {
  return (
    <SiteProvider>
      <PaymentPage />
    </SiteProvider>
  );
}
