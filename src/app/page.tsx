import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth, signIn } from "@/auth";
import { Card, Logo } from "@/components/ui";
import { todayISO } from "@/lib/format";

export default function Home() {
  // The session is runtime data, so it is read inside Suspense and the
  // rest of the page can be prerendered.
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-center gap-2.5">
        <Logo size={40} />
        <span className="text-lg font-semibold">Kenzo YumFoods</span>
      </div>
      <Suspense
        fallback={<Card className="h-64 animate-pulse p-8">{null}</Card>}
      >
        <LoginCard />
      </Suspense>
    </main>
  );
}

async function LoginCard() {
  const session = await auth();
  if (session?.user) {
    redirect(
      session.user.role === "staff" ? "/staff" : `/order/${todayISO()}`,
    );
  }

  return (
      <Card className="p-8 text-center">
        <h1 className="text-xl font-semibold">Welcome!</h1>
        <p className="mt-2 text-base text-muted">
          Log in with Facebook to place your order, or to manage orders if
          you&apos;re staff.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("facebook", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-[#1877F2] text-[15px] font-medium text-white active:scale-[.98]"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
            </svg>
            Continue with Facebook
          </button>
        </form>
        <p className="mt-4 text-[13px] text-muted">
          We only use your name so we know whose order it is.
        </p>
      </Card>
  );
}
