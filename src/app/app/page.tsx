import type { Metadata } from "next";
import { WorkspaceLoader } from "@/components/workspace/loader";

export const metadata: Metadata = {
  title: "Workspace",
  description: "Today's command center, career pipeline, wallet, and memory bank.",
};

export default function WorkspacePage() {
  return <WorkspaceLoader />;
}
