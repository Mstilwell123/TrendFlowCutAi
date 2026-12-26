export type PrivacyKind = "api_key" | "token" | "password" | "email" | "phone";

export type PrivacySource = "transcript" | "caption" | "metadata" | "ocr";

export type PrivacyFinding = {
  id: string;
  kind: PrivacyKind;
  label: string;
  snippet: string;
  timestamp: number | null;
  source: PrivacySource;
};

export type PrivacyScanStatus = "clean" | "flagged" | "error";

export type PrivacyScanResult = {
  status: PrivacyScanStatus;
  findings: PrivacyFinding[];
  scannedAt: string;
  sources: PrivacySource[];
  ocrAvailable: boolean;
  error: string | null;
};

export type ScanChunk = {
  text: string;
  source: PrivacySource;
  timestamp?: number | null;
};

type PatternRule = {
  kind: PrivacyKind;
  label: string;
  pattern: RegExp;
};

const RULES: PatternRule[] = [
  {
    kind: "api_key",
    label: "API key",
    pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  },
  {
    kind: "api_key",
    label: "GitHub token",
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
  },
  {
    kind: "api_key",
    label: "GitHub fine-grained token",
    pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  },
  {
    kind: "api_key",
    label: "Google API key",
    pattern: /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  },
  {
    kind: "api_key",
    label: "AWS access key",
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    kind: "token",
    label: "Bearer token",
    pattern: /\bBearer\s+[A-Za-z0-9._\-+/=]{12,}\b/gi,
  },
  {
    kind: "token",
    label: "JWT token",
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    kind: "password",
    label: "Password or passphrase",
    pattern:
      /\b(?:password|passwd|passphrase|passcode)\b(?:\s*(?:is|=|:)\s*|\s+)["']?[^\s"']{4,}/gi,
  },
  {
    kind: "api_key",
    label: "Secret assignment",
    pattern:
      /\b(?:api[_-]?key|secret(?:[_-]?key)?|access[_-]?token|auth[_-]?token|private[_-]?key)\b\s*[:=]\s*["']?[^\s"']{6,}/gi,
  },
  {
    kind: "email",
    label: "Email address",
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    kind: "phone",
    label: "Phone number",
    pattern:
      /(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b|\+\d{1,3}[\s.-]?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g,
  },
];

function maskSnippet(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (trimmed.length <= 8) return `${trimmed.slice(0, 2)}…`;
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-3)}`;
}

function findingId(kind: PrivacyKind, source: PrivacySource, snippet: string, timestamp: number | null): string {
  return `${kind}:${source}:${timestamp ?? "na"}:${snippet}`;
}

export function scanText(chunk: ScanChunk): PrivacyFinding[] {
  const findings: PrivacyFinding[] = [];
  const seen = new Set<string>();
  const text = chunk.text || "";
  if (!text.trim()) return findings;

  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null = rule.pattern.exec(text);
    while (match) {
      const raw = match[0];
      const snippet = maskSnippet(raw);
      const timestamp = chunk.timestamp ?? null;
      const id = findingId(rule.kind, chunk.source, snippet, timestamp);
      if (!seen.has(id)) {
        seen.add(id);
        findings.push({
          id,
          kind: rule.kind,
          label: rule.label,
          snippet,
          timestamp,
          source: chunk.source,
        });
      }
      match = rule.pattern.exec(text);
    }
  }
  return findings;
}

export function scanChunks(
  chunks: ScanChunk[],
  options?: { ocrAvailable?: boolean; error?: string | null },
): PrivacyScanResult {
  try {
    const seen = new Set<string>();
    const findings = chunks.flatMap((chunk) => scanText(chunk)).filter((finding) => {
      const key = `${finding.kind}:${finding.source}:${finding.snippet}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const sources = [...new Set(chunks.map((chunk) => chunk.source))];
    return {
      status: findings.length > 0 ? "flagged" : "clean",
      findings,
      scannedAt: new Date().toISOString(),
      sources,
      ocrAvailable: Boolean(options?.ocrAvailable),
      error: options?.error ?? null,
    };
  } catch (error) {
    return {
      status: "error",
      findings: [],
      scannedAt: new Date().toISOString(),
      sources: [],
      ocrAvailable: Boolean(options?.ocrAvailable),
      error: error instanceof Error ? error.message : "Privacy scan failed",
    };
  }
}

export function emptyPrivacyScan(error?: string): PrivacyScanResult {
  return {
    status: error ? "error" : "clean",
    findings: [],
    scannedAt: new Date().toISOString(),
    sources: [],
    ocrAvailable: false,
    error: error ?? null,
  };
}

export function parsePrivacyScan(raw: string | null | undefined): PrivacyScanResult | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PrivacyScanResult;
    if (!parsed || !["clean", "flagged", "error"].includes(parsed.status)) {
      return emptyPrivacyScan("Stored privacy scan is unreadable");
    }
    return {
      status: parsed.status,
      findings: Array.isArray(parsed.findings) ? parsed.findings : [],
      scannedAt: parsed.scannedAt || new Date().toISOString(),
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      ocrAvailable: Boolean(parsed.ocrAvailable),
      error: parsed.error ?? null,
    };
  } catch {
    return emptyPrivacyScan("Stored privacy scan is unreadable");
  }
}

export function privacyNeedsReview(
  scan: PrivacyScanResult | null,
  acknowledged: boolean,
): boolean {
  if (!scan || !scan.scannedAt) return true;
  if (scan.status === "clean") return false;
  return !acknowledged;
}

const REDACT_PATTERNS = RULES.map((rule) => rule.pattern);

export function redactSensitiveText(text: string): string {
  let next = text;
  for (const pattern of REDACT_PATTERNS) {
    pattern.lastIndex = 0;
    next = next.replace(pattern, "[redacted]");
  }
  return next;
}
