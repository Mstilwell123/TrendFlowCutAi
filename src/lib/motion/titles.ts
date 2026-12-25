export const MOTION_TITLE_PRESETS = [
  "none",
  "bold-hook",
  "lower-third",
  "price-cta",
] as const;

export type MotionTitleId = (typeof MOTION_TITLE_PRESETS)[number];

export type MotionTitlePreset = {
  id: MotionTitleId;
  label: string;
  durationSec: number;
  placement: "none" | "top" | "bottom" | "center";
};

export type MotionTitleCopy = {
  hook: string;
  product: string;
  price: string;
  action: string;
};

export const MOTION_TITLE_CONFIG: Record<MotionTitleId, MotionTitlePreset> = {
  none: { id: "none", label: "None", durationSec: 0, placement: "none" },
  "bold-hook": {
    id: "bold-hook",
    label: "Bold Hook Banner",
    durationSec: 2.6,
    placement: "top",
  },
  "lower-third": {
    id: "lower-third",
    label: "Clean Lower Third",
    durationSec: 4,
    placement: "bottom",
  },
  "price-cta": {
    id: "price-cta",
    label: "Price & CTA Pop",
    durationSec: 2.8,
    placement: "center",
  },
};

export function parseMotionTitle(value: unknown): MotionTitleId {
  return MOTION_TITLE_PRESETS.includes(value as MotionTitleId)
    ? (value as MotionTitleId)
    : "none";
}

export function serializeMotionTitle(id: MotionTitleId): string {
  return parseMotionTitle(id);
}

export function motionTitleLabel(id: MotionTitleId): string {
  return MOTION_TITLE_CONFIG[parseMotionTitle(id)].label;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function motionTitleCopy(input: {
  hook?: string | null;
  product?: string | null;
  price?: string | null;
  action?: string | null;
}): MotionTitleCopy {
  return {
    hook: (input.hook || input.product || "Watch this").trim() || "Watch this",
    product: (input.product || "Your product").trim() || "Your product",
    price: (input.price || "").trim(),
    action: (input.action || "Tap the shop link").trim() || "Tap the shop link",
  };
}

export function motionTitleInnerHtml(id: MotionTitleId, copy: MotionTitleCopy): string {
  const preset = parseMotionTitle(id);
  if (preset === "bold-hook") {
    return `<div class="hf-banner"><span>${escapeHtml(copy.hook)}</span></div>`;
  }
  if (preset === "lower-third") {
    return `<div class="hf-lower"><strong>${escapeHtml(copy.product)}</strong><em>${escapeHtml(copy.action)}</em></div>`;
  }
  if (preset === "price-cta") {
    const price = copy.price ? `<b>${escapeHtml(copy.price)}</b>` : "";
    return `<div class="hf-pop">${price}<span>${escapeHtml(copy.action)}</span></div>`;
  }
  return "";
}

export function motionTitleCss(): string {
  return `
.hf-stage{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Source Sans 3",Segoe UI,sans-serif}
.hf-banner,.hf-lower,.hf-pop{position:absolute;left:8%;right:8%;animation:hf-in .55s ease both}
.hf-banner{top:8%;background:#116a63;color:#f6f3ec;border-radius:18px;padding:16px 18px;font-size:28px;font-weight:800;line-height:1.15;box-shadow:0 12px 30px rgba(17,106,99,.28)}
.hf-lower{bottom:14%;background:rgba(255,253,248,.94);color:#1c1917;border-radius:16px;padding:12px 16px;border:1px solid #e4dccb}
.hf-lower strong{display:block;font-size:22px}
.hf-lower em{display:block;font-style:normal;color:#116a63;font-weight:700;margin-top:4px}
.hf-pop{top:38%;text-align:center;background:#1c1917;color:#f6f3ec;border-radius:24px;padding:18px 16px}
.hf-pop b{display:block;font-size:42px;color:#7ddecf}
.hf-pop span{display:block;margin-top:6px;font-size:20px;font-weight:700}
@keyframes hf-in{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
`;
}

export function motionTitleDocument(id: MotionTitleId, copy: MotionTitleCopy): string {
  const inner = motionTitleInnerHtml(id, copy);
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<style>
html,body{margin:0;width:1080px;height:1920px;background:transparent}
${motionTitleCss()}
.hf-stage{position:relative;width:1080px;height:1920px}
.hf-banner{font-size:64px;padding:36px 40px;border-radius:36px}
.hf-lower{padding:28px 32px;border-radius:28px}
.hf-lower strong{font-size:52px}
.hf-lower em{font-size:36px}
.hf-pop{padding:40px 32px;border-radius:40px}
.hf-pop b{font-size:96px}
.hf-pop span{font-size:44px}
</style>
</head>
<body>
<div class="hf-stage">${inner}</div>
</body>
</html>`;
}

export function motionTitleFallbackText(id: MotionTitleId, copy: MotionTitleCopy): string {
  const preset = parseMotionTitle(id);
  if (preset === "bold-hook") return copy.hook;
  if (preset === "lower-third") return `${copy.product} · ${copy.action}`;
  if (preset === "price-cta") return [copy.price, copy.action].filter(Boolean).join(" · ");
  return "";
}
