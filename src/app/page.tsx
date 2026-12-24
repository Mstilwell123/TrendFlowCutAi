import Link from "next/link";
import { FEATURE_PAGE } from "@/lib/featurePage";

export default function FeaturePage() {
  return (
    <div className="feature-shell">
      <header className="feature-top">
        <p className="feature-brand">
          TrendFlow<span>.ai</span>
        </p>
        <Link href="/app" className="feature-app-link">
          App
        </Link>
      </header>
      <main className="feature-page">
        <h1>TrendFlow.ai</h1>
        <div className="feature-split">
          <section className="feature-col" aria-labelledby="trendflow-heading">
            <h2 id="trendflow-heading">{FEATURE_PAGE.trendflow.heading}</h2>
            <p>{FEATURE_PAGE.trendflow.paragraph}</p>
            <ul>
              {FEATURE_PAGE.trendflow.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
          <section className="feature-col" aria-labelledby="cutai-heading">
            <h2 id="cutai-heading">{FEATURE_PAGE.cutai.heading}</h2>
            <p>{FEATURE_PAGE.cutai.paragraph}</p>
            <ul>
              {FEATURE_PAGE.cutai.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
