import { Buffer } from "node:buffer";
import {
  analysisCategories,
  type AnalysisRequest,
  type SourceFileInput,
} from "./types.js";
import { isAnalysisCategory } from "./analyzer.js";

export const MAX_FILES = 20;
export const MAX_FILE_BYTES = 1024 * 1024;
export const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const supportedExtensions = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);

export class RequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequestValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeRelativePath(path: string): boolean {
  if (
    path.length === 0 ||
    path.length > 500 ||
    /^[a-zA-Z]:/.test(path) ||
    path.includes("\0") ||
    path.includes("\\") ||
    path.startsWith("/")
  ) {
    return false;
  }

  return !path.split("/").some((segment) => segment === ".." || segment === ".");
}

export function validateAnalysisRequest(value: unknown): AnalysisRequest {
  if (!isRecord(value)) {
    throw new RequestValidationError("Request body must be a JSON object.");
  }

  if (!Array.isArray(value.files) || value.files.length === 0) {
    throw new RequestValidationError("Provide at least one source file.");
  }
  if (value.files.length > MAX_FILES) {
    throw new RequestValidationError(`A scan may include at most ${MAX_FILES} files.`);
  }

  if (!Array.isArray(value.categories) || value.categories.length === 0) {
    throw new RequestValidationError("Select at least one analysis category.");
  }
  if (
    value.categories.length > analysisCategories.length ||
    !value.categories.every(isAnalysisCategory)
  ) {
    throw new RequestValidationError("One or more analysis categories are invalid.");
  }

  const paths = new Set<string>();
  let totalBytes = 0;
  const files: SourceFileInput[] = value.files.map((file, index) => {
    if (!isRecord(file)) {
      throw new RequestValidationError(`File at index ${index} must be an object.`);
    }
    if (typeof file.path !== "string" || !isSafeRelativePath(file.path)) {
      throw new RequestValidationError(
        `File at index ${index} must have a safe, relative path.`,
      );
    }
    const extension = file.path.slice(file.path.lastIndexOf(".")).toLowerCase();
    if (!supportedExtensions.has(extension)) {
      throw new RequestValidationError(
        `File "${file.path}" must be JavaScript or TypeScript source.`,
      );
    }
    if (paths.has(file.path)) {
      throw new RequestValidationError(`Duplicate file path: ${file.path}.`);
    }
    paths.add(file.path);

    if (typeof file.content !== "string" || file.content.trim().length === 0) {
      throw new RequestValidationError(
        `File "${file.path}" must contain non-empty source code.`,
      );
    }

    const bytes = Buffer.byteLength(file.content, "utf8");
    if (bytes > MAX_FILE_BYTES) {
      throw new RequestValidationError(
        `File "${file.path}" exceeds the 1 MiB file limit.`,
      );
    }
    totalBytes += bytes;

    return { path: file.path, content: file.content };
  });

  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new RequestValidationError("Combined source files exceed the 5 MiB limit.");
  }

  return {
    files,
    categories: [...new Set(value.categories)],
  };
}
