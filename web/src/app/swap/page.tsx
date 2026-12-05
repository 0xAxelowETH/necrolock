import { redirect } from "next/navigation";

/** Old route, kept so old links still work: moved to /explore. */
export default function Page() {
  redirect("/explore");
}
