import { useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "../components/Icon";
import {
  scanCategories,
  type ScanCategoryId,
} from "../types";
import type { IconName } from "../components/Icon";

const allowedExtensions = [".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".vue", ".svelte"];
const maximumFileSize = 1024 * 1024;
const categoryIcons: Record<ScanCategoryId, IconName> = {
  functional: "bug",
  quality: "code",
  accessibility: "accessibility",
  security: "lock",
  performance: "gauge",
};

type SourceMethod = "github" | "source";

function getGithubUrlError(value: string) {
  try {
    const url = new URL(value);
    const [owner, repository] = url.pathname
      .split("/")
      .filter(Boolean);

    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com") {
      return "Use an https://github.com/owner/repository URL.";
    }

    if (!owner || !repository || repository === ".git") {
      return "Include both the GitHub owner and repository name.";
    }

    return null;
  } catch {
    return "Enter a valid GitHub repository URL.";
  }
}

interface NewScanPageProps {
  defaultCategories: Record<ScanCategoryId, boolean>;
}

export function NewScanPage({ defaultCategories }: NewScanPageProps) {
  const [sourceMethod, setSourceMethod] = useState<SourceMethod>("github");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [sourceCode, setSourceCode] = useState("");
  const [sourceFileName, setSourceFileName] = useState("");
  const [selectedCategories, setSelectedCategories] = useState(defaultCategories);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);

  const selectedCount = scanCategories.filter(
    (category) => selectedCategories[category.id],
  ).length;
  const hasInput = sourceMethod === "github"
    ? repositoryUrl.trim().length > 0
    : sourceCode.trim().length > 0;
  const canPrepare = selectedCount > 0 && hasInput && !isReadingFile;

  function changeSourceMethod(method: SourceMethod) {
    setSourceMethod(method);
    setNotice(null);
    setUrlError(null);
    setSourceError(null);
    setFileError(null);
  }

  function toggleCategory(category: ScanCategoryId) {
    const nextCount = selectedCount + (selectedCategories[category] ? -1 : 1);
    setSelectedCategories((current) => ({
      ...current,
      [category]: !current[category],
    }));
    setCategoryError(
      nextCount === 0 ? "Select at least one scan category." : null,
    );
    setNotice(null);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    setFileError(null);
    setSourceError(null);
    setNotice(null);

    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      setFileError(`Choose a frontend source file (${allowedExtensions.join(", ")}).`);
      event.currentTarget.value = "";
      return;
    }

    if (file.size > maximumFileSize) {
      setFileError("Files must be 1 MB or smaller. You can paste a smaller excerpt instead.");
      event.currentTarget.value = "";
      return;
    }

    setIsReadingFile(true);
    try {
      const contents = await file.text();
      setSourceCode(contents);
      setSourceFileName(file.name);
    } catch {
      setFileError("The selected file could not be read. Try another file or paste the code.");
      setSourceFileName("");
    } finally {
      setIsReadingFile(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (selectedCount === 0) {
      setCategoryError("Select at least one scan category.");
      return;
    }

    if (sourceMethod === "github") {
      const error = getGithubUrlError(repositoryUrl.trim());
      if (error) {
        setUrlError(error);
        return;
      }
      setUrlError(null);
    } else if (!sourceCode.trim()) {
      setSourceError("Add or upload source code before continuing.");
      return;
    }

    setNotice(
      sourceMethod === "github"
        ? "The API is not connected yet. No repository was fetched and no scan was started."
        : "The API is not connected yet. Your code stays in this browser; nothing was uploaded or scanned.",
    );
  }

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            ANALYSIS SETUP
          </div>
          <h1 className="page-title">New scan</h1>
          <p className="page-description">
            Choose a source and the areas you want FrontendGuard to review.
          </p>
        </div>
        <span className="draft-badge">
          <Icon name="sparkle" size={14} />
          UI preview
        </span>
      </section>

      <form className="scan-form" onSubmit={handleSubmit} noValidate>
        <section aria-labelledby="source-title" className="panel form-panel">
          <div className="form-section-heading">
            <span className="step-number">01</span>
            <div>
              <h2 id="source-title" className="panel-title">
                Choose your source
              </h2>
              <p className="panel-subtitle">
                Start from a public repository or share a small code sample.
              </p>
            </div>
          </div>

          <div aria-label="Source method" className="source-tabs" role="tablist">
            <button
              aria-selected={sourceMethod === "github"}
              aria-controls="source-panel-github"
              className={`source-tab${sourceMethod === "github" ? " is-selected" : ""}`}
              id="source-tab-github"
              onClick={() => changeSourceMethod("github")}
              role="tab"
              type="button"
            >
              <Icon name="github" size={18} />
              GitHub repository
            </button>
            <button
              aria-selected={sourceMethod === "source"}
              aria-controls="source-panel-code"
              className={`source-tab${sourceMethod === "source" ? " is-selected" : ""}`}
              id="source-tab-code"
              onClick={() => changeSourceMethod("source")}
              role="tab"
              type="button"
            >
              <Icon name="code" size={18} />
              Paste or upload code
            </button>
          </div>

          {sourceMethod === "github" ? (
            <div
              aria-labelledby="source-tab-github"
              className="field-group"
              id="source-panel-github"
              role="tabpanel"
            >
              <label className="field-label" htmlFor="repository-url">
                Repository URL
              </label>
              <div className={`input-with-icon${urlError ? " has-error" : ""}`}>
                <Icon name="github" size={18} />
                <input
                  aria-describedby={urlError ? "repository-error" : "repository-hint"}
                  aria-invalid={Boolean(urlError)}
                  autoComplete="url"
                  id="repository-url"
                  onBlur={() => {
                    if (repositoryUrl.trim()) {
                      setUrlError(getGithubUrlError(repositoryUrl.trim()));
                    }
                  }}
                  onChange={(event) => {
                    setRepositoryUrl(event.target.value);
                    setUrlError(null);
                    setNotice(null);
                  }}
                  placeholder="https://github.com/owner/repository"
                  type="url"
                  value={repositoryUrl}
                />
              </div>
              {urlError ? (
                <p className="field-error" id="repository-error">
                  {urlError}
                </p>
              ) : (
                <p className="field-hint" id="repository-hint">
                  Enter a repository URL. Repository access is not connected in this preview.
                </p>
              )}
            </div>
          ) : (
            <div
              aria-labelledby="source-tab-code"
              className="field-group"
              id="source-panel-code"
              role="tabpanel"
            >
              <div className="code-input-heading">
                <label className="field-label" htmlFor="source-code">
                  Source code
                </label>
                <span className="code-input-language">JS · TS · HTML · CSS</span>
              </div>
              <textarea
                aria-describedby={sourceError ? "source-error" : "source-hint"}
                aria-invalid={Boolean(sourceError)}
                className="code-textarea"
                id="source-code"
                onChange={(event) => {
                  setSourceCode(event.target.value);
                  setSourceError(null);
                  setNotice(null);
                }}
                onBlur={() => {
                  if (!sourceCode.trim()) {
                    setSourceError("Add or upload source code before continuing.");
                  }
                }}
                placeholder={"// Paste a component or a small source file\nfunction Example() {\n  return <main>Hello, FrontendGuard</main>;\n}"}
                spellCheck={false}
                value={sourceCode}
              />
              <div className="source-input-footer">
                <span
                  className={sourceError ? "field-error" : "field-hint"}
                  id={sourceError ? "source-error" : "source-hint"}
                >
                  {sourceError ?? "Source stays in this browser; no code is uploaded."}
                </span>
                <span className="source-count">{sourceCode.length.toLocaleString()} chars</span>
              </div>
              {fileError && <p className="field-error">{fileError}</p>}
              <div className="upload-row">
                <label className={`upload-button${isReadingFile ? " is-disabled" : ""}`} htmlFor="source-file">
                  <Icon name={isReadingFile ? "clock" : "upload"} size={16} />
                  {isReadingFile ? "Reading file…" : sourceFileName || "Choose a source file"}
                </label>
                <input
                  accept={allowedExtensions.join(",")}
                  className="visually-hidden"
                  disabled={isReadingFile}
                  id="source-file"
                  onChange={(event) => void handleFileChange(event)}
                  type="file"
                />
                <span className="upload-limit">1 MB max · One file</span>
              </div>
            </div>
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
              {selectedCount} of {scanCategories.length} selected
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
                <span aria-hidden="true" className="category-check">
                  <Icon name="check" size={13} />
                </span>
              </label>
            ))}
          </div>
          {categoryError && <p className="field-error">{categoryError}</p>}
        </section>

        <div className="scan-form-footer">
          <div className="privacy-note">
            <Icon name="lock" size={15} />
            <span>
              No source is sent or analyzed until a backend is connected.
            </span>
          </div>
          <button
            className="button button-primary submit-button"
            disabled={!canPrepare}
            type="submit"
          >
            {isReadingFile ? "Reading source file…" : "Prepare scan"}
            {!isReadingFile && <Icon name="arrowUpRight" size={16} />}
          </button>
        </div>
        {notice && (
          <div className="submission-notice" role="status">
            <Icon name="info" size={17} />
            <span>{notice}</span>
          </div>
        )}
      </form>
    </div>
  );
}
