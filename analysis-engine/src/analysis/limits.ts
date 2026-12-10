export interface AnalysisLimits {
  maxFindings: number;
  maxAnalysisWork: number;
}

const maximumFindingLimit = 10_000;
const maximumWorkLimit = 5_000_000;

function readLimit(
  environment: NodeJS.ProcessEnv,
  name: string,
  defaultValue: number,
  hardMaximum: number,
): number {
  const value = environment[name];
  if (value === undefined) return defaultValue;

  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`${name} must be a positive integer.`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > hardMaximum) {
    throw new Error(`${name} must not exceed ${hardMaximum}.`);
  }
  return parsed;
}

export function readAnalysisLimits(
  environment: NodeJS.ProcessEnv = process.env,
): AnalysisLimits {
  return {
    maxFindings: readLimit(environment, "MAX_FINDINGS", 1_000, maximumFindingLimit),
    maxAnalysisWork: readLimit(
      environment,
      "MAX_ANALYSIS_WORK",
      1_000_000,
      maximumWorkLimit,
    ),
  };
}
