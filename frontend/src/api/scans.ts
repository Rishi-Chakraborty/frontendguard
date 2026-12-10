import type { ScanCategoryId, ScanResult } from "../types";
import { isScanResult } from "./scanResponse";

export interface ScanSourceFile {
  path: string;
  content: string;
}

export interface CreateScanPayload {
  files: ScanSourceFile[];
  categories: ScanCategoryId[];
}

export class ScanApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ScanApiError";
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080")
  .replace(/\/+$/, "");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getErrorMessage(response: Response) {
  try {
    const body: unknown = await response.json();
    if (
      isRecord(body) &&
      isRecord(body.error) &&
      typeof body.error.message === "string"
    ) {
      return body.error.message;
    }
  } catch {
    throw new ScanApiError(
      `The scan API returned an unreadable error response (HTTP ${response.status}).`,
      response.status,
    );
  }
  return `The scan request failed (HTTP ${response.status}).`;
}

export async function createScan(payload: CreateScanPayload): Promise<ScanResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/scans`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ScanApiError(
      "Could not reach the FrontendGuard API. Check that the Java API is running and try again.",
    );
  }

  if (!response.ok) {
    throw new ScanApiError(await getErrorMessage(response), response.status);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ScanApiError("The scan API returned an unreadable response.", response.status);
  }
  if (!isScanResult(body)) {
    throw new ScanApiError("The scan API returned a response in an unexpected format.");
  }

  return body;
}
