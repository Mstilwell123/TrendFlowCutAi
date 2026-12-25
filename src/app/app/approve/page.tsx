import { redirect } from "next/navigation";

export default function ApproveRedirect() {
  redirect("/app/send");
}
