import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ProductSource } from "../types/contract.ts";
import { generate } from "./lib/generate.ts";

const portal = fileURLToPath(new URL("..", import.meta.url));
const list = resolve(portal, process.env["DOCS_PRODUCTS"] || "products.json");
const sources = process.env["DOCS_SOURCES"];

try {
  const products = JSON.parse(readFileSync(list, "utf8")) as ProductSource[];
  const manifest = generate({ portal, products, sources: sources ? resolve(portal, sources) : undefined });
  for (const product of manifest.products) {
    console.log(`${product.slug}: ${product.versions.map((version) => version.version).join(", ")}`);
  }
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
