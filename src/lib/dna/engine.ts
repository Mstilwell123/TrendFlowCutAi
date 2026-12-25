import type {
  DnaBaseline,
  DnaDisplayMetrics,
  DnaFinding,
  DnaMetrics,
  DnaPlatform,
  DnaPostRecord,
  DnaRecap,
  DnaSnapshot,
  DnaSuggestion,
  DnaTip,
  MetricValue,
} from "./types";

export const DNA_POST_THRESHOLD = 3;

export function formatMetric(value: MetricValue | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "n/a";
  return String(value);
}

export function displayMetrics(metrics: DnaMetrics): DnaDisplayMetrics {
  return {
    views: formatMetric(metrics.views),
    likes: formatMetric(metrics.likes),
    comments: formatMetric(metrics.comments),
    shares: formatMetric(metrics.shares),
    saves: formatMetric(metrics.saves),
    linkClicks: formatMetric(metrics.linkClicks),
  };
}

export function generalTips(): DnaTip[] {
  return [
    {
      kind: "general",
      label: "General tip",
      text: "Open by naming the problem in the first three seconds.",
    },
    {
      kind: "general",
      label: "General tip",
      text: "Show the product while you say what it does.",
    },
    {
      kind: "general",
      label: "General tip",
      text: "End with one clear ask, such as a comment word or a shop link.",
    },
  ];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function numeric(values: MetricValue[]): number[] {
  return values.filter((value): value is number => value !== null && Number.isFinite(value));
}

export function postsWithMetrics(posts: DnaPostRecord[]): DnaPostRecord[] {
  return posts.filter((post) =>
    [
      post.metrics.views,
      post.metrics.likes,
      post.metrics.comments,
      post.metrics.shares,
      post.metrics.saves,
      post.metrics.linkClicks,
    ].some((value) => value !== null),
  );
}

export function platformBaselines(
  posts: DnaPostRecord[],
): Partial<Record<DnaPlatform, DnaBaseline>> {
  const grouped = new Map<DnaPlatform, DnaPostRecord[]>();
  for (const post of postsWithMetrics(posts)) {
    const list = grouped.get(post.platform) || [];
    list.push(post);
    grouped.set(post.platform, list);
  }
  const baselines: Partial<Record<DnaPlatform, DnaBaseline>> = {};
  for (const [platform, list] of grouped) {
    baselines[platform] = {
      views: median(numeric(list.map((post) => post.metrics.views))),
      likes: median(numeric(list.map((post) => post.metrics.likes))),
      comments: median(numeric(list.map((post) => post.metrics.comments))),
    };
  }
  return baselines;
}

function vsBaselineLabel(
  post: DnaPostRecord,
  baseline: DnaBaseline | undefined,
): string | null {
  if (!baseline || post.metrics.views === null || baseline.views === null) {
    return post.metrics.views === null ? "Views n/a" : null;
  }
  const delta = post.metrics.views - baseline.views;
  if (Math.abs(delta) < 1) return "About your usual views on this platform";
  if (delta > 0) {
    return `${Math.round(delta)} views above your usual ${Math.round(baseline.views)} on this platform`;
  }
  return `${Math.round(Math.abs(delta))} views below your usual ${Math.round(baseline.views)} on this platform`;
}

export function fallbackFindings(
  posts: DnaPostRecord[],
  baselines: Partial<Record<DnaPlatform, DnaBaseline>>,
): DnaFinding[] {
  const scored = postsWithMetrics(posts)
    .filter((post) => post.metrics.views !== null)
    .map((post) => {
      const baseline = baselines[post.platform]?.views ?? post.metrics.views ?? 0;
      return { post, delta: (post.metrics.views ?? 0) - (baseline ?? 0) };
    })
    .sort((a, b) => b.delta - a.delta);

  const findings: DnaFinding[] = [];
  const best = scored[0];
  const worst = scored[scored.length - 1];
  if (best) {
    findings.push({
      postId: best.post.id,
      whatDiffered: `This ${best.post.platform} post beat your usual views. Opening: "${best.post.hook || best.post.title}".`,
      suggestion: "Open the next video by naming the problem in the first three seconds.",
    });
  }
  if (worst && worst.post.id !== best?.post.id) {
    findings.push({
      postId: worst.post.id,
      whatDiffered: `This ${worst.post.platform} post landed below your usual views. Opening: "${worst.post.hook || worst.post.title}".`,
      suggestion: "Show the product sooner, while you say what it does.",
    });
  }
  return findings;
}

export function fallbackRecap(
  posts: DnaPostRecord[],
  findings: DnaFinding[],
): DnaRecap {
  const ranked = postsWithMetrics(posts)
    .filter((post) => post.metrics.views !== null)
    .sort((a, b) => (b.metrics.views ?? 0) - (a.metrics.views ?? 0));
  const best = ranked[0];
  const bestName = best ? best.title || best.hook || "your strongest post" : "your posts";
  const views = best?.metrics.views;
  const viewText = views === null || views === undefined ? "n/a" : String(views);
  const suggestion = findings[0]?.suggestion || "Open by naming the problem in the first three seconds.";
  return {
    summary: `${bestName} did best this round, with ${viewText} views. ${suggestion} These notes come only from the results you logged.`,
    bestPostIds: ranked.slice(0, 2).map((post) => post.id),
    source: "fallback",
  };
}

export function fallbackSuggestions(findings: DnaFinding[]): DnaSuggestion[] {
  const unique = [...new Set(findings.map((finding) => finding.suggestion))];
  return unique.slice(0, 2).map((text, index) => ({
    id: `fallback-${index + 1}`,
    text,
    source: "fallback" as const,
  }));
}

export function buildDnaSnapshot(
  posts: DnaPostRecord[],
  extras?: {
    recap?: DnaRecap | null;
    suggestions?: DnaSuggestion[];
    findings?: DnaFinding[];
  },
): DnaSnapshot {
  const counted = postsWithMetrics(posts);
  const baselines = platformBaselines(posts);
  const ready = counted.length >= DNA_POST_THRESHOLD;
  const findings = ready
    ? extras?.findings && extras.findings.length > 0
      ? extras.findings
      : fallbackFindings(posts, baselines)
    : [];
  const recap = ready ? extras?.recap || fallbackRecap(posts, findings) : null;
  const suggestions = ready
    ? extras?.suggestions && extras.suggestions.length > 0
      ? extras.suggestions.slice(0, 2)
      : fallbackSuggestions(findings)
    : [];

  return {
    status: ready ? "ready" : "still_learning",
    headline: ready ? "What your videos taught" : "Still learning",
    postsWithMetrics: counted.length,
    posts: posts.map((post) => ({
      ...post,
      display: displayMetrics(post.metrics),
      vsBaseline: ready ? vsBaselineLabel(post, baselines[post.platform]) : null,
    })),
    generalTips: ready ? [] : generalTips(),
    findings,
    recap,
    suggestions,
    baselines: ready ? baselines : {},
  };
}
