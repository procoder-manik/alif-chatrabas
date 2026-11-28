import { redirect } from "next/navigation";

/** The bill page grew into the members-only accounts page (electricity is one line there). */
export default function BillsPage() {
  redirect("/accounts");
}
