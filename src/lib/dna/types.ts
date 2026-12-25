export const DNA_PLATFORMS = [
  "tiktok",
  "youtube",
  "instagram",
  "facebook",
  "linkedin",
  "x",
] as const;

export type DnaPlatform = (typeof DNA_PLATFORMS)[number];

export type MetricValue = number | null;

export type DnaMetrics = {
  views: MetricValue;
  likes: MetricValue;
  comments: MetricValue;
  shares: MetricValue;
  saves: MetricValue;
  linkClicks: MetricValue;
  capturedAt: string;
  source: string;
};

export type DnaPostRecord = {
  id: string;
  videoId: string | null;
  platform: DnaPlatform;
  title: string;
  hook: string;
  postedAt: string;
  metrics: DnaMetrics;
};

export type DnaDisplayMetrics = {
  views: string;
  likes: string;
  comments: string;
  shares: string;
  saves: string;
  linkClicks: string;
};

export type DnaTip = {
  kind: "general" | "learned";
  label: string;
  text: string;
};

export type DnaFinding = {
  postId: string;
  whatDiffered: string;
  suggestion: string;
};

export type DnaSuggestion = {
  id: string;
  text: string;
  source: "grok-bot" | "fallback";
};

export type DnaRecap = {
  summary: string;
  bestPostIds: string[];
  source: "grok-bot" | "fallback";
};

export type DnaBaseline = {
  views: number | null;
  likes: number | null;
  comments: number | null;
};

export type DnaSnapshot = {
  status: "still_learning" | "ready";
  headline: string;
  postsWithMetrics: number;
  posts: Array<DnaPostRecord & { display: DnaDisplayMetrics; vsBaseline: string | null }>;
  generalTips: DnaTip[];
  findings: DnaFinding[];
  recap: DnaRecap | null;
  suggestions: DnaSuggestion[];
  baselines: Partial<Record<DnaPlatform, DnaBaseline>>;
};
