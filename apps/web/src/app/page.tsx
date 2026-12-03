import { redirect } from "next/navigation";

/** Home → space list; live workspace is `/spaces/[id]`. */
export default function HomePage() {
  redirect("/spaces");
}
