import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { ProductSource } from "../../types/contract.ts";

export interface Checkout {
  root: string;
  repo: string;
  branch: string;
  current: boolean;
}

export function git(folder: string, ...args: string[]): string {
  return execFileSync("git", ["-C", folder, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();
}

function tryGit(folder: string, ...args: string[]): string | undefined {
  try {
    return git(folder, ...args);
  } catch {
    return undefined;
  }
}

function clone(cache: string, repo: string, branch: string | undefined): Checkout {
  const folder = join(cache, ...repo.split("/"), branch ? `branch-${branch.replaceAll("/", "-")}` : "current");
  if (!existsSync(join(folder, ".git"))) {
    mkdirSync(dirname(folder), { recursive: true });
    const args = ["clone", "--quiet", "--filter=blob:none", ...(branch ? ["--branch", branch] : [])];
    execFileSync("git", [...args, `https://github.com/${repo}.git`, folder], { stdio: ["ignore", "ignore", "pipe"] });
  } else {
    git(folder, "fetch", "--quiet", "--prune", "origin");
    git(folder, "remote", "set-head", "origin", "--auto");
  }
  const head = branch ?? git(folder, "symbolic-ref", "--short", "refs/remotes/origin/HEAD").replace(/^origin\//, "");
  git(folder, "checkout", "--quiet", "--force", "-B", head, `origin/${head}`);
  return { root: folder, repo, branch: head, current: !branch };
}

function local(sources: string, repo: string, branch: string | undefined): Checkout {
  const name = repo.split("/")[1]!;
  const root = resolve(sources, branch ? `${name}@${branch}` : name);
  if (!existsSync(root)) throw new Error(`${repo}: the folder ${root} does not exist`);
  const found = existsSync(join(root, ".git")) ? tryGit(root, "symbolic-ref", "--short", "refs/remotes/origin/HEAD") : undefined;
  return { root, repo, branch: branch ?? found?.replace(/^origin\//, "") ?? "main", current: !branch };
}

/**
 * Every version of a product, the current one first.
 *
 * @param sources Folder of local clones; without it the repository is cloned or fetched into `cache`.
 */
export function checkouts(source: ProductSource, cache: string, sources: string | undefined): Checkout[] {
  if (!/^[\w.-]+\/[\w.-]+$/.test(source.repo)) throw new Error(`"${source.repo}" is not an owner/name repository`);
  return [undefined, ...source.versions].map((branch) => (sources ? local(sources, source.repo, branch) : clone(cache, source.repo, branch)));
}

/** Date of the last commit of each file of `docs/`, keyed by its path in the repository. */
export function lastUpdates(root: string): Map<string, string> {
  const dates = new Map<string, string>();
  const prefix = tryGit(root, "rev-parse", "--show-prefix");
  if (prefix === undefined) return dates;
  const log = tryGit(root, "-c", "core.quotepath=false", "log", "--format=%x01%cI", "--name-only", "--relative", "--", "docs") ?? "";
  let date = "";
  for (const line of log.split("\n")) {
    if (line.startsWith("\u0001")) date = line.slice(1);
    else if (line && !dates.has(line)) dates.set(line, date);
  }
  return dates;
}
