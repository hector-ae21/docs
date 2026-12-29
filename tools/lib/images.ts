import { existsSync, readFileSync } from "node:fs";

export interface Size {
  width: number;
  height: number;
}

/** Intrinsic size of an SVG or PNG, so that a page keeps its place while images load. */
export function imageSize(file: string): Size | undefined {
  if (file.endsWith(".png")) {
    const data = readFileSync(file);
    return data.length > 24 ? { width: data.readUInt32BE(16), height: data.readUInt32BE(20) } : undefined;
  }
  if (!file.endsWith(".svg")) return undefined;
  const root = /<svg\b[^>]*>/.exec(readFileSync(file, "utf8"))?.[0] ?? "";
  const box = /\sviewBox="\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(root);
  const side = (name: string): number | undefined => {
    const value = new RegExp(`\\s${name}="([\\d.]+)(?:px|pt)?"`).exec(root)?.[1];
    return value ? Number(value) : undefined;
  };
  const width = side("width") ?? (box ? Number(box[1]) : undefined);
  const height = side("height") ?? (box ? Number(box[2]) : undefined);
  return width && height ? { width: Math.round(width), height: Math.round(height) } : undefined;
}

/** The color an SVG paints behind its drawing, as PlantUML writes it on the root element. */
export function svgBackground(file: string): string | undefined {
  if (!file.endsWith(".svg")) return undefined;
  const root = /<svg\b[^>]*>/.exec(readFileSync(file, "utf8"))?.[0] ?? "";
  return /\sstyle="[^"]*\bbackground:\s*(#[0-9a-fA-F]{3,8})\b/.exec(root)?.[1];
}

/** The variant of an SVG for a language: `name-es.svg` next to `name.svg`. */
export function localizedImage(file: string, language: string): string {
  const variant = file.replace(/\.svg$/, `-${language}.svg`);
  return variant !== file && existsSync(variant) ? variant : file;
}
