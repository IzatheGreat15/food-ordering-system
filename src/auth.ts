import NextAuth from "next-auth";
import Facebook from "next-auth/providers/facebook";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type Role = "staff" | "customer";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role; name?: string | null; image?: string | null };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Facebook],
  session: { strategy: "jwt" },
  pages: { signIn: "/" },
  callbacks: {
    async jwt({ token, profile }) {
      // `profile` is only present on the sign-in request.
      if (profile?.id) {
        const facebookId = String(profile.id);
        const now = new Date().toISOString();
        // Create the user on first login. Existing rows keep their role.
        const { error: insertError } = await supabaseAdmin
          .from("users")
          .upsert(
            { facebook_id: facebookId, name: profile.name ?? null },
            { onConflict: "facebook_id", ignoreDuplicates: true },
          );
        if (insertError) throw new Error(`users insert: ${insertError.message}`);
        const { data, error } = await supabaseAdmin
          .from("users")
          .update({ name: profile.name ?? null, last_login: now })
          .eq("facebook_id", facebookId)
          .select("role")
          .single();
        if (error) throw new Error(`users update: ${error.message}`);
        token.fbId = facebookId;
        token.role = data.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = String(token.fbId ?? token.sub ?? "");
      session.user.role = (token.role as Role) ?? "customer";
      return session;
    },
  },
});
