import type { Metadata } from "next";
import AdminApp from "@/components/admin/AdminApp";

export const metadata: Metadata = { title: "Dashboard — MAARIF MUN", robots: { index: false, follow: false } };

export default function AdminPage() {
  return <AdminApp />;
}
