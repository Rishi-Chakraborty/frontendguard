import { useState, type ChangeEvent, type FormEvent } from "react";
import { createScan, ScanApiError, type ScanSourceFile } from "../api/scans";
import { Icon } from "../components/Icon";
import { ScanResultsPanel } from "../components/ScanResultsPanel";
import {
  allowedSourceExtensions,
  scanLimits,
  validateScanSubmission,
  validateUploadCandidate,
} from "../scanValidation";
import {
  scanCategories,
  type ScanCategoryId,
  type ScanResult,
} from "../types";
import type { IconName } from "../components/Icon";

const categoryIcons: Record<ScanCategoryId, IconName> = {
  functional: "bug",
  quality: "code",
  accessibility: "accessibility",
  security: "lock",
  performance: "gauge",
};

type SourceMethod = "upload" | "paste";
type SubmissionStatus = "idle" | "reading" | "analyzing";

interface NewScanPageProps {
  defaultCategories: Record<ScanCategoryId, boolean>;
  onScanComplete: (result: ScanResult, files: ScanSourceFile[]) => void;
}

export function NewScanPage({
  defaultCategories,
  onScanComplete,
}: NewScanPageProps) {
  const [sourceMethod, setSourceMethod] = useState<SourceMethod>("upload");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [sourceCode, setSourceCode] = useState("");
  const [sourcePath, setSourcePath] = useState("src/PastedSource.tsx");
  const [selectedCategories, setSelectedCategories] = useState(defaultCategories);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionStatus, setSubmissionStatus] =
    useState<SubmissionStatus>("idle");
  const [result, setResult] = useState<ScanResult | null>(null);

  const supportedCategories = scanCategories.filter((category) => category.supported);
  const selectedCount = supportedCategories.filter(
    (category) => selectedCategories[category.id],
  ).length;
  const isBusy = submissionStatus !== "idle";

  function clearPreviousResult() {
    setResult(null);
    setSubmissionError(null);
  }

  function changeSourceMethod(method: SourceMethod) {
    setSourceMethod(method);
    setInputError(null);
    clearPreviousResult();
  }

  function toggleCategory(category: ScanCategoryId) {
    if (!scanCategories.find((item) => item.id === category)?.supported) return;
    const nextCount = selectedCount + (selectedCategories[category] ? -1 : 1);
    setSelectedCategories((current) => ({
      ...current,
      [category]: !current[category],
    }));
    setCategoryError(
      nextCount === 0 ? "Select at least one scan category." : null,
    );
    clearPreviousResult();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const incomingFiles = Array.from(input.files ?? []);
    input.value = "";
    if (incomingFiles.length === 0) return;

    setInputError(null);
    clearPreviousResult();
    const nextFiles = [...selectedFiles];
    const errors: string[] = [];

    for (const file of incomingFiles) {
      const path = file.webkitRelativePath || file.name;
      const error = validateUploadCandidate(
        { name: file.name, path, size: file.size },
        nextFiles.map((existing) => ({
          path: existing.webkitRelativePath || existing.name,
          size: existing.size,
        })),
      );
      if (error) {
        errors.push(error);
        continue;
      }
      nextFiles.push(file);
    }

    setSelectedFiles(nextFiles);
    if (errors.length > 0) {
      setInputError(errors.join(" "));
    }
  }

  function removeFile(path: string) {
    setSelectedFiles((current) =>
      current.filter((file) => (file.webkitRelativePath || file.name) !== path),
    );
    setInputError(null);
    clearPreviousResult();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionError(null);
    setInputError(null);
    setCategoryError(null);
    setResult(null);

    if (selectedCount === 0) {
      setCategoryError("Select at least one scan category.");
      return;
    }

    let files: ScanSourceFile[];
    setSubmissionStatus("reading");
    try {
      if (sourceMethod === "upload") {
        if (selectedFiles.length === 0) {
          setInputError("Choose at least one source file to scan.");
          return;
        }

        files = await Promise.all(
          selectedFiles.map(async (file) => ({
            path: file.webkitRelativePath || file.name,
            content: await file.text(),
          })),
        );
      } else {
        files = [{ path: sourcePath.trim(), content: sourceCode }];
      }

      const categories = supportedCategories
        .filter((category) => selectedCategories[category.id])
        .map((category) => category.id);
      const validationError = validateScanSubmission(files, categories);
      if (validationError) {
        setInputError(validationError);
        return;
      }
    } catch (error) {
      setSubmissionError(
        error instanceof Error
          ? `Could not read the selected source: ${error.message}`
          : "Could not read the selected source.",
      );
      return;
    } finally {
      setSubmissionStatus("idle");
    }

    setSubmissionStatus("analyzing");
    try {
      const scanResult = await createScan({
        files,
        categories: supportedCategories
          .filter((category) => selectedCategories[category.id])
          .map((category) => category.id),
      });
      setResult(scanResult);
      onScanComplete(scanResult, files);
    } catch (error) {
      setSubmissionError(
        error instanceof ScanApiError
          ? error.message
          : "The scan could not be completed. Please try again.",
      );
    } finally {
      setSubmissionStatus("idle");
    }
  }

  const statusLabel =
    submissionStatus === "reading"
      ? "Reading source files…"
      : submissionStatus === "analyzing"
        ? "Analyzing source…"
        : "Run scan";

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            STATIC ANALYSIS
          </div>
          <h1 className="page-title">New scan</h1>
          <p className="page-description">
            Send source files to the FrontendGuard API for a focused static
            analysis.
          </p>
        </div>
        <span className="draft-badge">
          <Icon name="sparkle" size={14} />
          Synchronous scan
        </span>
      </section>

      <form className="scan-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <section aria-labelledby="source-title" className="panel form-panel">
          <div className="form-section-heading">
            <span className="step-number">01</span>
            <div>
              <h2 id="source-title" className="panel-title">
                Choose your source
              </h2>
              <p className="panel-subtitle">
                Upload JavaScript or TypeScript files, or paste a source excerpt.
              </p>
            </div>
          </div>

          <div aria-label="Source method" className="source-tabs" role="tablist">
            <button
              aria-selected={sourceMethod === "upload"}
              aria-controls="source-panel-upload"
              className={`source-tab${sourceMethod === "upload" ? " is-selected" : ""}`}
              id="source-tab-upload"
              onClick={() => changeSourceMethod("upload")}
              role="tab"
              type="button"
            >
              <Icon name="upload" size={17} />
              Upload files
            </button>
            <button
              aria-selected={sourceMethod === "paste"}
              aria-controls="source-panel-paste"
              className={`source-tab${sourceMethod === "paste" ? " is-selected" : ""}`}
              id="source-tab-paste"
              onClick={() => changeSourceMethod("paste")}
              role="tab"
              type="button"
            >
              <Icon name="code" size={18} />
              Paste source
            </button>
          </div>

          {sourceMethod === "upload" ? (
            <div
              aria-labelledby="source-tab-upload"
              className="field-group"
              id="source-panel-upload"
              role="tabpanel"
            >
              <span className="field-label">Source files</span>
              <label
                className={`file-dropzone${isBusy ? " is-disabled" : ""}`}
                htmlFor="source-files"
              >
                <span className="file-drop-icon">
                  <Icon name="upload" size={20} />
                </span>
                <span className="file-drop-copy">
                  <strong>Choose source files</strong>
                    <span>
                      .js, .jsx, .ts, .tsx · Up to {scanLimits.maxFiles} files · 1 MiB each
                    </span>
                </span>
                <span className="button button-secondary file-browse-button">
                  Browse files
                </span>
              </label>
              <input
                accept={allowedSourceExtensions.join(",")}
                className="visually-hidden"
                disabled={isBusy}
                id="source-files"
                multiple
                onChange={handleFileChange}
                type="file"
              />
              {selectedFiles.length > 0 && (
                <ul aria-label="Selected source files" className="selected-file-list">
                  {selectedFiles.map((file) => {
                    const path = file.webkitRelativePath || file.name;
                    return (
                      <li className="selected-file" key={path}>
                        <Icon name="file" size={15} />
                        <span className="selected-file-path">{path}</span>
                        <span className="selected-file-size">
                          {(file.size / 1024).toFixed(1)} KB
                        </span>
                        <button
                          aria-label={`Remove ${path}`}
                          className="icon-button remove-file-button"
                          disabled={isBusy}
                          onClick={() => removeFile(path)}
                          type="button"
                        >
                          <Icon name="close" size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <div
              aria-labelledby="source-tab-paste"
              className="field-group"
              id="source-panel-paste"
              role="tabpanel"
            >
              <div className="code-input-heading">
                <label className="field-label" htmlFor="source-path">
                  File path
                </label>
                <span className="code-input-language">JS · JSX · TS · TSX</span>
              </div>
              <input
                className="path-input"
                disabled={isBusy}
                id="source-path"
                onChange={(event) => {
                  setSourcePath(event.target.value);
                  setInputError(null);
                  clearPreviousResult();
                }}
                value={sourcePath}
              />
              <label className="field-label" htmlFor="source-code">
                Source code
              </label>
              <textarea
                aria-describedby={inputError ? "source-error" : "source-hint"}
                aria-invalid={Boolean(inputError)}
                className="code-textarea"
                disabled={isBusy}
                id="source-code"
                onChange={(event) => {
                  setSourceCode(event.target.value);
                  setInputError(null);
                  clearPreviousResult();
                }}
                placeholder={"function Example() {\n  return <main>Hello, FrontendGuard</main>;\n}"}
                spellCheck={false}
                value={sourceCode}
              />
              <div className="source-input-footer">
                <span
                  className={inputError ? "field-error" : "field-hint"}
                  id={inputError ? "source-error" : "source-hint"}
                >
                  {inputError ?? "Source code is sent to the configured API only when you run a scan."}
                </span>
                <span className="source-count">
                  {sourceCode.length.toLocaleString()} chars
                </span>
              </div>
            </div>
          )}
          {inputError && sourceMethod === "upload" && (
            <p className="field-error form-input-error" role="alert">
              {inputError}
            </p>
          )}
        </section>

        <section aria-labelledby="categories-title" className="panel form-panel">
          <div className="form-section-heading">
            <span className="step-number">02</span>
            <div>
              <h2 id="categories-title" className="panel-title">
                What should we look for?
              </h2>
              <p className="panel-subtitle">
                Select one or more areas to include in your scan.
              </p>
            </div>
            <span className="selection-count">
              {selectedCount} of {supportedCategories.length} available selected
            </span>
          </div>

          <div className="category-grid">
            {scanCategories.map((category, index) => (
              <label
                className={`category-option${selectedCategories[category.id] ? " is-checked" : ""}`}
                key={category.id}
              >
                <input
                  checked={selectedCategories[category.id]}
                  disabled={isBusy || !category.supported}
                  onChange={() => toggleCategory(category.id)}
                  type="checkbox"
                />
                <span className={`category-icon category-icon-${index}`}>
                  <Icon name={categoryIcons[category.id]} size={17} />
                </span>
                <span className="category-copy">
                  <strong>{category.label}</strong>
                  <span>{category.description}</span>
                </span>
                {!category.supported && (
                  <span className="availability-chip">Coming soon</span>
                )}
                <span aria-hidden="true" className="category-check">
                  <Icon name="check" size={13} />
                </span>
              </label>
            ))}
          </div>
          {categoryError && (
            <p className="field-error form-input-error" role="alert">
              {categoryError}
            </p>
          )}
        </section>

        <div className="scan-form-footer">
          <div className="privacy-note">
            <Icon name="lock" size={15} />
            <span>
              Source is analyzed by your API; submitted code is never executed.
            </span>
          </div>
          <button
            className="button button-primary submit-button"
            disabled={
              isBusy ||
              selectedCount === 0 ||
              (sourceMethod === "upload" && selectedFiles.length === 0) ||
              (sourceMethod === "paste" && !sourceCode.trim())
            }
            type="submit"
          >
            {isBusy && <span aria-hidden="true" className="loading-spinner" />}
            {statusLabel}
            {!isBusy && <Icon name="arrowUpRight" size={16} />}
          </button>
        </div>

        {submissionError && (
          <div className="submission-error" role="alert">
            <Icon name="info" size={17} />
            <span>{submissionError}</span>
          </div>
        )}
      </form>

      {result && <ScanResultsPanel result={result} />}
    </div>
  );
}
