import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kamínek",
    short_name: "Kamínek",
    description: "Náš malý kamínek v kapse, dokud nejsme zase spolu.",
    lang: "cs",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#e6e8e3",
    theme_color: "#e6e8e3",
    icons: [
      { src: "/icons/icon-192.png?v=12", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png?v=12", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png?v=12", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
