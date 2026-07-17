import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VitaMind AI Wellness Companion",
    short_name: "VitaMind",
    description: "Private wellness tracking and educational guidance.",
    start_url: "/",
    display: "standalone",
    background_color: "#060a12",
    theme_color: "#10b981",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
