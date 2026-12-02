import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./globals.css";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/toast";
import { ConfirmProvider } from "@/components/confirm";
import { getCurrentUser } from "@/lib/auth";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RPS OBE — Fakultas Farmasi UMI",
  description: "Sistem penyusunan kurikulum dan Rencana Pembelajaran Semester (RPS) berbasis Outcome-Based Education Fakultas Farmasi UMI.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const isLogin = pathname === "/login";
  const user = await getCurrentUser();
  if (user && isLogin) redirect("/dashboard");

  // Token ada tapi tidak valid (user null) di halaman terproteksi → paksa login.
  if (!user && !isLogin) {
    redirect("/login");
  }

  return (
    <html lang="id" className={`${inter.variable} h-full`}>
      <body className="min-h-full">
        <ToastProvider>
          <ConfirmProvider>
            {user ? <Shell user={user}>{children}</Shell> : children}
          </ConfirmProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

