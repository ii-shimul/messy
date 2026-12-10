import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "messy",
    short_name: "messy",
    description: "Bangladesh shared mess meal, bazar, and expense register",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3EEE3",
    theme_color: "#1A1A1A",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
