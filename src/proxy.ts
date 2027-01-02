import { NextResponse } from "next/server";
import { auth } from "@/auth";

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;

  if (!user) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }
  if (pathname.startsWith("/staff") && user.role !== "staff") {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }
  return NextResponse.next();
});

export const config = { matcher: ["/staff/:path*", "/order/:path*"] };
