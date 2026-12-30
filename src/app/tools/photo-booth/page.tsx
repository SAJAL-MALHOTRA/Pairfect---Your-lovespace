import { SoloBooth } from "@/components/public-tools/solo-booth";
import { ToolPage, toolMetadata } from "../tool-page";

export const metadata = toolMetadata("photo-booth");

export default function Page() {
  return (
    <ToolPage slug="photo-booth">
      <SoloBooth />
    </ToolPage>
  );
}
