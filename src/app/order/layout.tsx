import { auth } from "@/auth";
import { SessionSync } from "@/components/session-sync";

export default async function OrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const u = session?.user;
  return (
    <>
      {u && <SessionSync user={{ id: u.id, name: u.name ?? "Customer" }} />}
      {children}
    </>
  );
}
