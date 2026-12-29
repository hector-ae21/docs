import { resolve } from "node:path";
import { checkProduct, formatProblem } from "./lib/checks.ts";

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: node tools/check.ts <folder with docs/>");
  process.exit(2);
}
const { product, problems } = checkProduct(resolve(folder));
for (const problem of problems) console.error(formatProblem(problem));
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s) in ${folder}`);
  process.exit(1);
}
console.log(`${product!.config.title} ${product!.version}: ${product!.pages.length} pages, no problems`);
