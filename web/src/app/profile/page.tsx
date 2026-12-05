import { redirect } from "next/navigation";

/** Old route, kept so old links still work: moved to /portfolio. */
export default function Page() {
  redirect("/portfolio");
}
