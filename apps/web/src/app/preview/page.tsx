import { WorkspacePreview } from "@/features/workspace/dashboard";
export const metadata = {
  title: "Workspace preview · Hoppin",
  robots: { index: false },
};
export default function Page() {
  return <WorkspacePreview />;
}
