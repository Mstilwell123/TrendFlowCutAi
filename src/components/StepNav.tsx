import Link from "next/link";

const STEPS = [
  { href: "/app", label: "1. Talk" },
  { href: "/app/check", label: "2. Check the cut" },
  { href: "/app/send", label: "3. Send" },
];

export function StepNav({
  current,
  batchId,
}: {
  current: 1 | 2 | 3;
  batchId?: string | null;
}) {
  return (
    <ol className="step-nav">
      {STEPS.map((step, index) => {
        const n = (index + 1) as 1 | 2 | 3;
        const href =
          batchId && n > 1 ? `${step.href}?batch=${batchId}` : step.href;
        return (
          <li key={step.href}>
            {n === current ? (
              <span className="current">{step.label}</span>
            ) : (
              <Link href={href}>{step.label}</Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
