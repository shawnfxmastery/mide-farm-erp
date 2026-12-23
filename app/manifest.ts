import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mide's Farm & Poultry",
    short_name: "Mide Farm",
    description: "Mide Farm management and alerts",
    start_url: "/dashboard-v2",
    scope: "/",
    display: "standalone",
    background_color: "#f3f2f1",
    theme_color: "#08713e",
    icons: [{ src: "/logo.png", sizes: "1024x1024", type: "image/png" }],
  };
}
