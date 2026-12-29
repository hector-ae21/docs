import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const portal = fileURLToPath(new URL("..", import.meta.url));
const env = {
  ...process.env,
  DOCS_PRODUCTS: "tests/fixtures/products.json",
  DOCS_SOURCES: "tests/fixtures/sources",
};
const started = Date.now();

function run(name: string, command: string): Promise<void> {
  const from = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(command, { cwd: portal, env, shell: true });
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    child.on("close", (code) => {
      const seconds = ((Date.now() - from) / 1000).toFixed(1);
      if (code === 0) {
        console.log(`ok    ${name} (${seconds}s)`);
        resolve();
      } else {
        console.error(`FAIL  ${name} (${seconds}s)\n${output}`);
        reject(new Error(name));
      }
    });
  });
}

async function settle(tasks: Promise<void>[]): Promise<void> {
  const failed = (await Promise.allSettled(tasks)).filter((result) => result.status === "rejected");
  if (failed.length > 0) throw new Error("checks failed");
}

async function site(): Promise<void> {
  await run("typecheck", "npx astro check");
  await run("build", "npx astro build --force");
  await settle([
    run("links", "node tools/links.ts"),
    run("html", 'npx html-validate "dist/**/*.html"'),
    run("browser", "npx playwright test"),
  ]);
}

try {
  await run("sync", "node tools/sync.ts");
  await settle([
    run("unit tests", 'node --test "tests/unit/*.test.ts"'),
    run("check fixtures", "node tools/check.ts tests/fixtures/sources/sample-tool"),
    site(),
  ]);
  console.log(`\nverified in ${((Date.now() - started) / 1000).toFixed(0)}s`);
} catch {
  process.exit(1);
}
