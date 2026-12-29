import type { APIRoute } from "astro";
import { appManifest } from "../../data/app.ts";

export const GET: APIRoute = () =>
  new Response(JSON.stringify(appManifest("es")), { headers: { "Content-Type": "application/manifest+json" } });
