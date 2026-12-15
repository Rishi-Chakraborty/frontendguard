import { createApp } from "./app.js";
import { readAnalysisLimits } from "./analysis/limits.js";

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST?.trim() || "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`PORT must be an integer between 1 and 65535; received "${process.env.PORT}"`);
}

const limits = readAnalysisLimits();
const app = createApp(limits);

app.listen(port, host, () => {
  console.info(`FrontendGuard analysis engine listening on http://${host}:${port}`);
});
