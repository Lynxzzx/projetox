import { redirect } from "next/navigation";

export default function RegistroRedirectPage() {
  redirect("/conta?modo=registro");
}
