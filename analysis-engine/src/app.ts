import type { ErrorRequestHandler } from "express";
import express from "express";
import { analyze } from "./analysis/analyzer.js";
import { readAnalysisLimits, type AnalysisLimits } from "./analysis/limits.js";
import {
  RequestValidationError,
  validateAnalysisRequest,
} from "./analysis/validation.js";

export function createApp(limits: AnalysisLimits = readAnalysisLimits()) {
  const app = express();
  app.use(express.json({ limit: "32mb" }));

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.post("/analyze", (request, response, next) => {
    try {
      const input = validateAnalysisRequest(request.body);
      response.json(analyze(input, limits));
    } catch (error) {
      next(error);
    }
  });

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    if (error instanceof RequestValidationError) {
      response.status(400).json({
        error: { code: "INVALID_SCAN_REQUEST", message: error.message },
      });
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "type" in error &&
      error.type === "entity.too.large"
    ) {
      response.status(413).json({
        error: {
          code: "REQUEST_TOO_LARGE",
          message: "Request body exceeds the 32 MiB limit.",
        },
      });
      return;
    }

    if (error instanceof SyntaxError && "body" in error) {
      response.status(400).json({
        error: { code: "INVALID_JSON", message: "Request body must contain valid JSON." },
      });
      return;
    }

    console.error("Analysis request failed:", error);
    response.status(500).json({
      error: {
        code: "ANALYSIS_FAILED",
        message: "The analysis request could not be completed.",
      },
    });
  };
  app.use(errorHandler);

  return app;
}
