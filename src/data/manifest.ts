import type { Manifest, PortalData, SiteProduct, Version } from "../../types/manifest.ts";
import data from "../generated/manifest.json";

export const manifest = data as unknown as Manifest;

export interface Current {
  product: SiteProduct;
  version: Version;
  page: PortalData;
}

/** The product, version and page a generated page belongs to. */
export function current(portal: PortalData | undefined): Current | undefined {
  const product = manifest.products.find((item) => item.slug === portal?.product);
  const version = product?.versions.find((item) => item.major === portal?.major);
  return portal && product && version ? { product, version, page: portal } : undefined;
}
