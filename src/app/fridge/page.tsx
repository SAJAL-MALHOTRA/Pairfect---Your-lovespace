import { redirect } from "next/navigation";

export default function FridgeRedirectPage() {
  redirect("/moments?view=board");
}
