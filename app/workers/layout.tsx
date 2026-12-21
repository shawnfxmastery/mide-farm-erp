import AuthGuard from "@/components/v2/auth/AuthGuard";

export default function LegacyLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard>{children}</AuthGuard>;
}
