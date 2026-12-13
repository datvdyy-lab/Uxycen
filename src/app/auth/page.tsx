import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or create a Uxycen account, or continue in guest demo mode.",
};

export default function AuthPage() {
  return <AuthCard />;
}
