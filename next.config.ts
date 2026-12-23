import type { NextConfig } from "next";

// This branch is a test preview and must never build against the live farm.
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://vuannrgwbhstjddnjdts.supabase.co") {
  throw new Error("Phone-alert test preview requires the isolated test database URL.");
}

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
