import { Icon } from "./Icon";
import type { ScanFinding } from "../types";

const categoryLabels: Record<ScanFinding["category"], string> = {
  functional: "Functional",
  quality: "Code quality",
  accessibility: "Accessibility",
  security: "Security",
  performance: "Performance",
};

export function FindingList({ findings }: { findings: ScanFinding[] }) {
  if (findings.length === 0) {
    return (
      <div className="scan-clean-state" role="status">
        <span className="scan-clean-icon">
          <Icon name="checkCircle" size={20} />
        </span>
        <div>
          <strong>No findings in the selected categories</strong>
          <p>
            This static scan completed successfully. Review code and test
            behavior as usual.
          </p>
        </div>
      </div>
    );
  }

  const groupedFindings = findings.reduce<Map<string, ScanFinding[]>>(
    (groups, finding) => {
      const current = groups.get(finding.filePath) ?? [];
      current.push(finding);
      groups.set(finding.filePath, current);
      return groups;
    },
    new Map(),
  );

  return (
    <div className="finding-file-list">
      {[...groupedFindings.entries()].map(([filePath, fileFindings]) => (
        <section
          aria-label={`Findings in ${filePath}`}
          className="finding-file-group"
          key={filePath}
        >
          <div className="finding-file-heading">
            <span className="finding-file-icon">
              <Icon name="file" size={15} />
            </span>
            <code>{filePath}</code>
            <span className="finding-file-count">
              {fileFindings.length} {fileFindings.length === 1 ? "finding" : "findings"}
            </span>
          </div>
          <div className="finding-list">
            {fileFindings.map((finding) => (
              <article className="finding-card" key={finding.id}>
                <div className="finding-card-heading">
                  <span
                    className={`severity-badge severity-${finding.severity}`}
                  >
                    <span aria-hidden="true" className="status-dot" />
                    {finding.severity}
                  </span>
                  <span className="finding-category">
                    {categoryLabels[finding.category]}
                  </span>
                  <a
                    className="finding-location"
                    href={`#finding-${finding.id}`}
                    id={`finding-${finding.id}`}
                    aria-label={`${finding.filePath}, line ${finding.line}`}
                  >
                    Line {finding.line}
                  </a>
                </div>
                <h4>{finding.title}</h4>
                <p className="finding-description">{finding.description}</p>
                <div className="finding-fix">
                  <span className="finding-fix-label">
                    <Icon name="sparkle" size={13} />
                    Suggested fix
                  </span>
                  <p>{finding.suggestedFix}</p>
                </div>
                <div className="finding-rule-id">{finding.ruleId}</div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
