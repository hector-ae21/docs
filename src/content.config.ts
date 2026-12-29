import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";

const portal = z.object({
  product: z.string(),
  major: z.number(),
  page: z.string(),
  badge: z.enum(["pro", "free"]).optional(),
  since: z.string().optional(),
  hero: z.object({ eyebrow: z.string(), title: z.string(), highlight: z.string(), lead: z.string() }).optional(),
  actions: z.array(z.object({ label: z.string(), href: z.string(), primary: z.boolean() })).optional(),
  facts: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
});

export const collections = {
  docs: defineCollection({
    loader: docsLoader({ generateId: ({ entry }) => entry.replace(/\.md$/, "").replace(/\/index$/, "") }),
    schema: docsSchema({ extend: z.object({ portal: portal.optional() }) }),
  }),
};
