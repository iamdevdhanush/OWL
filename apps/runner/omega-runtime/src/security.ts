import { existsSync, lstatSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, relative, resolve } from "node:path";

const ENCODED_TRAVERSAL_RE = /%2e|%2f|%5c|%00|%25/i;
const UNC_PATH_RE = /^(\\\\|\/\/)/;

function assertSafeRawInput(rawPath: string, label: string): void {
  if (!rawPath || typeof rawPath !== "string") {
    throw new Error(`${label} must be a non-empty string`);
  }
  const trimmed = rawPath.trim();
  if (trimmed.includes("\0")) {
    throw new Error(`${label} contains null byte`);
  }
  if (trimmed.startsWith("-")) {
    throw new Error(`${label} rejected unexpected CLI flag: ${trimmed}`);
  }
  if (UNC_PATH_RE.test(trimmed)) {
    throw new Error(`${label} rejected UNC path: ${trimmed}`);
  }
  if (ENCODED_TRAVERSAL_RE.test(trimmed)) {
    throw new Error(`${label} rejected encoded traversal sequence`);
  }
  // Reject explicit '..' segments before resolution as defense-in-depth
  const segments = trimmed.split(/[\\/]+/);
  if (segments.includes("..")) {
    throw new Error(`${label} rejected path traversal segment '..'`);
  }
}

function resolveRealWithNearestParent(targetPath: string): string {
  const absTarget = resolve(targetPath);
  if (existsSync(absTarget)) {
    return realpathSync(absTarget);
  }
  const parent = dirname(absTarget);
  if (parent === absTarget) {
    return absTarget;
  }
  const realParent = resolveRealWithNearestParent(parent);
  return resolve(realParent, basename(absTarget));
}

export function isWithinDirectory(realTarget: string, realRoot: string): boolean {
  const rel = relative(realRoot, realTarget);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Resolve and canonicalize a path, enforcing containment within one of the allowed root directories.
 * Resolves symlinks to prevent symlink-escape attacks.
 */
export function resolveContainedPath(
  rawPath: string,
  allowedRoots: readonly string[],
  label = "path",
  options?: { allowRootItself?: boolean; requiredExtension?: string }
): string {
  assertSafeRawInput(rawPath, label);

  if (options?.requiredExtension && extname(rawPath).toLowerCase() !== options.requiredExtension) {
    throw new Error(`${label} must have extension ${options.requiredExtension}`);
  }

  const realTarget = resolveRealWithNearestParent(rawPath);

  // If the target exists and is a symlink, verify its resolved target is also inside allowedRoots
  if (existsSync(resolve(rawPath))) {
    const stat = lstatSync(resolve(rawPath));
    if (stat.isSymbolicLink()) {
      const linkTargetReal = realpathSync(resolve(rawPath));
      const linkContained = allowedRoots.some((root) => {
        if (!existsSync(root)) return false;
        const realRoot = realpathSync(resolve(root));
        return isWithinDirectory(linkTargetReal, realRoot) || (options?.allowRootItself && linkTargetReal === realRoot);
      });
      if (!linkContained) {
        throw new Error(`${label} symlink target escapes allowed directories`);
      }
    }
  }

  for (const root of allowedRoots) {
    if (!existsSync(root)) continue;
    const realRoot = realpathSync(resolve(root));
    if (isWithinDirectory(realTarget, realRoot) || (options?.allowRootItself && realTarget === realRoot)) {
      return realTarget;
    }
  }

  throw new Error(`${label} escapes allowed workspace directories: ${rawPath}`);
}

export function validateCliPayloadPath(rawInputPath: string): string {
  const allowedRoots = [
    process.env.OWL_PAYLOAD_ROOT,
    tmpdir(),
    process.cwd(),
  ].filter((v): v is string => Boolean(v));

  return resolveContainedPath(rawInputPath, allowedRoots, "CLI payload path", {
    requiredExtension: ".json",
  });
}

export function validateCapabilityExecutorPath(rawExecPath: string): string {
  const allowedRoots = [
    process.env.OWL_RUNNER_ROOT,
    resolve(process.cwd(), ".."),
    process.cwd(),
    tmpdir(),
  ].filter((v): v is string => Boolean(v));

  return resolveContainedPath(rawExecPath, allowedRoots, "capability_executor", {
    requiredExtension: ".py",
  });
}

export function validateStorePath(rawStorePath: string): string {
  const allowedRoots = [
    process.env.OWL_RUNS_ROOT,
    resolve(process.cwd(), ".omega_runs"),
    tmpdir(),
    process.cwd(),
  ].filter((v): v is string => Boolean(v));

  return resolveContainedPath(rawStorePath, allowedRoots, "store_path", {
    requiredExtension: ".json",
  });
}

export function validateRepoPath(rawRepoPath: string): string {
  const allowedRoots = [
    process.env.OWL_WORKSPACES_ROOT,
    resolve(process.cwd(), "..", "..", ".owl_workspaces"),
    resolve(process.cwd(), "..", "..", "packages"),
    tmpdir(),
    process.cwd(),
  ].filter((v): v is string => Boolean(v));

  return resolveContainedPath(rawRepoPath, allowedRoots, "repo_path", {
    allowRootItself: true,
  });
}
