import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        worker_email: { label: "Email", type: "email" },
        worker_password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        try {
          const res = await fetch(`${API_URL}/api/v1/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              worker_email: credentials.worker_email,
              worker_password: credentials.worker_password,
            }),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            const detail = errData?.detail || "Invalid email or password. Please try again.";
            throw new Error(detail);
          }

          const data = await res.json();

          return {
            id: data.worker.id,
            name: data.worker.worker_name,
            email: data.worker.worker_email,
            accessToken: data.access_token,
            worker_id: data.worker.id,
            worker_role: data.worker.worker_role,
            role_label: data.worker.role_label ?? "",
            worker_name: data.worker.worker_name,
            worker_shop_name: data.worker.worker_shop_name,
            worker_branch_name: data.worker.worker_branch_name ?? null,
            worker_shop_image: data.worker.worker_shop_image,
            permissions: data.worker.permissions ?? {},
          };
        } catch (error: any) {
          throw error;
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.accessToken = user.accessToken;
        token.worker_id = user.worker_id;
        token.worker_role = user.worker_role;
        token.role_label = user.role_label;
        token.worker_name = user.worker_name;
        token.worker_shop_name = user.worker_shop_name;
        token.worker_branch_name = user.worker_branch_name ?? null;
        token.worker_shop_image = user.worker_shop_image;
        token.permissions = user.permissions;
      }
      return token;
    },
    session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.user.worker_id = token.worker_id as string;
      session.user.worker_role = token.worker_role as string;
      session.user.role_label = (token.role_label as string) ?? "";
      session.user.worker_name = token.worker_name as string;
      session.user.worker_shop_name = token.worker_shop_name as string;
      session.user.worker_branch_name = (token.worker_branch_name as string) ?? null;
      session.user.worker_shop_image = token.worker_shop_image as string;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      session.user.permissions = (token.permissions as any) ?? {};
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
});
