import type { ScanCategoryId } from "./types";

export const scanLimits = {
  maxFileBytes: 1024 * 1024,
  maxTotalSourceBytes: 5 * 1024 * 1024,
  maxRequestBytes: 5 * 1024 * 1024,
  maxFiles: 20,
} as const;

export const allowedSourceExtensions = [
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
] as const;

const textEncoder = new TextEncoder();
const allowedExtensionSet: ReadonlySet<string> = new Set(allowedSourceExtensions);

export interface UploadCandidate {
  name: string;
  path: string;
  size: number;
}

export interface ExistingUpload {
  path: string;
  size: number;
}

export interface ScanSourceForValidation {
  path: string;
  content: string;
}

export function isSafeRelativePath(path: string): boolean {
  return (
    path.trim().length > 0 &&
    path.length <= 500 &&
    !/^[a-zA-Z]:/.test(path) &&
    !path.startsWith("/") &&
    !path.includes("\\") &&
    !path.includes("\0") &&
    !path.split("/").some((segment) => segment === "." || segment === "..")
  );
}

function hasSupportedExtension(path: string): boolean {
  const extension = path.slice(path.lastIndexOf(".")).toLowerCase();
  return allowedExtensionSet.has(extension);
}

export function validateUploadCandidate(
  candidate: UploadCandidate,
  existing: ExistingUpload[],
): string | null {
  if (!hasSupportedExtension(candidate.name)) {
    return `${candidate.name}: choose a JavaScript or TypeScript source file.`;
  }
  if (candidate.size === 0) {
    return `${candidate.name}: the source file is empty.`;
  }
  if (candidate.size > scanLimits.maxFileBytes) {
    return `${candidate.name}: files must be 1 MiB or smaller.`;
  }
  if (!isSafeRelativePath(candidate.path)) {
    return `${candidate.name}: the file path must be relative and safe.`;
  }
  if (existing.some((file) => file.path === candidate.path)) {
    return `${candidate.name}: a file with this path is already selected.`;
  }
  if (existing.length >= scanLimits.maxFiles) {
    return `A scan may include at most ${scanLimits.maxFiles} files.`;
  }
  const combinedSize = existing.reduce((total, file) => total + file.size, candidate.size);
  if (combinedSize > scanLimits.maxTotalSourceBytes) {
    return "Selected source files must not exceed 5 MiB combined.";
  }
  return null;
}

export function validateScanSubmission(
  files: ScanSourceForValidation[],
  categories: ScanCategoryId[],
): string | null {
  if (files.length === 0) return "Choose at least one source file to scan.";
  if (files.length > scanLimits.maxFiles) {
    return `A scan may include at most ${scanLimits.maxFiles} files.`;
  }
  if (categories.length === 0) return "Select at least one scan category.";

  const paths = new Set<string>();
  let totalSourceBytes = 0;
  for (const file of files) {
    if (!isSafeRelativePath(file.path)) {
      return `File "${file.path}" must use a safe relative path.`;
    }
    if (!hasSupportedExtension(file.path)) {
      return `File "${file.path}" must use a JavaScript or TypeScript extension.`;
    }
    if (paths.has(file.path)) {
      return `Duplicate file path: ${file.path}.`;
    }
    paths.add(file.path);

    if (!file.content.trim()) {
      return `File "${file.path}" does not contain source code.`;
    }
    const fileBytes = textEncoder.encode(file.content).byteLength;
    if (fileBytes > scanLimits.maxFileBytes) {
      return `File "${file.path}" exceeds the 1 MiB file limit.`;
    }
    totalSourceBytes += fileBytes;
  }

  if (totalSourceBytes > scanLimits.maxTotalSourceBytes) {
    return "Combined source files must not exceed 5 MiB.";
  }
  if (
    textEncoder.encode(JSON.stringify({ files, categories })).byteLength >
    scanLimits.maxRequestBytes
  ) {
    return "The complete scan request, including JSON formatting, exceeds 5 MiB.";
  }
  return null;
}
