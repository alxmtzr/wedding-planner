import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hochzeitsplaner",
    short_name: "Hochzeit",
    description: "Kostenrechner, Vergleich, Gästeliste & Aufgaben für eure Hochzeit",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f4f8",
    theme_color: "#0071e3",
  };
}
