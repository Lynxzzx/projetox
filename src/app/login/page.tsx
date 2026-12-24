import { redirect } from "next/navigation";

export default function LoginRedirectPage() {
  redirect("/conta?modo=login");
}
