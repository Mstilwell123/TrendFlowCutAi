"use client";

import { useEffect, useState } from "react";

type Item = {
  id: string;
  niche: string;
  hook: string;
  format: string;
  source: string;
};

export default function ResearchPage() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    fetch("/api/research")
      .then((response) => response.json())
      .then((payload) => setItems(payload.items || []));
  }, []);

  return (
    <div>
      <h1>Research and hooks</h1>
      <p className="lede">
        Hook ideas for what to record. This preview uses clearly labeled sample
        data. It does not show live Kalodata figures.
      </p>
      <p>
        <span className="sample-tag">SAMPLE DATA</span>
      </p>
      <div className="grid">
        {items.map((item) => (
          <div className="card" key={item.id}>
            <div className="muted">{item.niche}</div>
            <h2 style={{ margin: "8px 0" }}>{item.hook}</h2>
            <p>{item.format}</p>
            <p className="muted">{item.source}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
