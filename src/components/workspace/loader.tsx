"use client";

import dynamic from "next/dynamic";

const WorkspaceShell = dynamic(
  () => import("@/components/workspace/shell").then((mod) => mod.WorkspaceShell),
  {
    ssr: false,
    loading: () => (
      <div className="grid min-h-screen place-items-center text-sm text-[var(--muted)]">Opening workspace…</div>
    ),
  },
);

export function WorkspaceLoader() {
  return <WorkspaceShell />;
}
