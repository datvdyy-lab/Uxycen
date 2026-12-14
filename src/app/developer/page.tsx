import type { Metadata } from "next";
import { DeveloperSettings } from "@/components/developer/developer-settings";

export const metadata: Metadata = {
  title: "Developer settings",
  robots: { index: false, follow: false },
};

export default function DeveloperPage() {
  return <DeveloperSettings />;
}
