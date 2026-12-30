import { CardMaker } from "@/components/public-tools/card-maker";
import { ToolPage, toolMetadata } from "../tool-page";

export const metadata = toolMetadata("bouquet");

export default function Page() {
  return (
    <ToolPage slug="bouquet">
      <CardMaker kind="bouquet" />
    </ToolPage>
  );
}
