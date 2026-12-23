import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pairfect — Private Sanctuary for Two",
    short_name: "Pairfect",
    description:
      "Your private digital sanctuary for two — shared wall, love letters, gratitude jar, cozy cinema, photobooth, and daily rituals.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FFF4F7",
    theme_color: "#FFF4F7",
    orientation: "portrait-primary",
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
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
