import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/inscripcion", "/login", "/privacidad", "/terminos"],
        disallow: [
          "/admin",
          "/admin/",
          "/dia-a-dia",
          "/dia-a-dia/",
          "/simulaciones",
          "/simulaciones/",
          "/mun",
          "/mun/",
          "/api/",
          "/pendiente",
          "/cambiar-contrasena",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
