"use client";

import { useEffect, useState } from "react";

type Usage = {
  usedMinutes: number;
  capMinutes: number;
  remainingMinutes: number;
  publicBillingEnabled: boolean;
  note: string;
};

const PLANS = [
  {
    name: "Flow Starter",
    price: "$15 / month",
    minutes: "45 minutes of raw footage",
  },
  {
    name: "Flow Creator",
    price: "$39 / month",
    minutes: "150 minutes of raw footage",
  },
  {
    name: "Flow Studio",
    price: "$79 / month",
    minutes: "400 minutes of raw footage",
  },
];

export default function BillingPage() {
  const [usage, setUsage] = useState<Usage | null>(null);

  useEffect(() => {
    fetch("/api/usage")
      .then((response) => response.json())
      .then(setUsage);
  }, []);

  const used = usage?.usedMinutes ?? 0;
  const cap = usage?.capMinutes ?? 60;
  const pct = Math.min(100, (used / cap) * 100);

  return (
    <div>
      <h1>Usage and proposed plans</h1>
      <p className="lede">
        Prices and caps below are PROPOSED. Public billing is off. Whop
        checkout is a documented integration point only; this preview does not
        create products, plans, or live charges.
      </p>
      <div className="card">
        <strong>Preview usage meter</strong>
        <p className="muted">{usage?.note}</p>
        <p>
          {used.toFixed(2)} of {cap} minutes used · {usage?.remainingMinutes ?? cap}{" "}
          left
        </p>
        <div
          style={{
            height: 12,
            background: "var(--bg-soft)",
            borderRadius: 999,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: "100%",
              background: "var(--accent)",
            }}
          />
        </div>
        <p className="muted">
          PUBLIC_BILLING_ENABLED=
          {usage?.publicBillingEnabled ? "true" : "false"}
        </p>
      </div>
      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginTop: 16 }}
      >
        {PLANS.map((plan) => (
          <div className="card" key={plan.name}>
            <div className="sample-tag">PROPOSED</div>
            <h2>{plan.name}</h2>
            <p>{plan.price}</p>
            <p className="muted">{plan.minutes}</p>
            <button className="btn secondary" disabled>
              Whop checkout unavailable
            </button>
          </div>
        ))}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <strong>Cost view</strong>
        <p className="muted">
          Measured cost per user: not enough data. This preview does not invent
          transcription, render, or margin numbers.
        </p>
      </div>
    </div>
  );
}
