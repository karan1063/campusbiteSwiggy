import { redirect } from "next/navigation";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import { getServerSession } from "@/lib/auth/session";

export const instant = false;

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(ROLE_HOME_PATH[session.role]);
  }
  redirect("/login");
}
