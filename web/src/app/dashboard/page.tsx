import { redirect } from "next/navigation";

/** Old route, kept so old links still work: moved to /. */
export default function Page() {
  redirect("/");
}
