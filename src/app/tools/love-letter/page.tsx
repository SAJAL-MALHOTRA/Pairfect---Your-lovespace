import { CardMaker } from "@/components/public-tools/card-maker";
import { ToolPage, toolMetadata } from "../tool-page";

export const metadata = toolMetadata("love-letter");

export default function Page() {
  return (
    <ToolPage slug="love-letter">
      <CardMaker kind="love-letter" />
    </ToolPage>
  );
}
