"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type Kit = {
  version: number;
  caption: string;
  hashtags: string;
  downloads: { video: string; caption: string; hashtags: string };
};

export default function PublishPage() {
  const params = useParams<{ id: string }>();
  const [kit, setKit] = useState<Kit | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/videos/${params.id}/kit`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Kit unavailable");
        setKit(payload);
      })
      .catch((err: Error) => setError(err.message));
  }, [params.id]);

  return (
    <div>
      <h1>Download kit</h1>
      <p className="lede">
        Manual posting only. TrendFlow.ai does not publish live to TikTok in
        this version. The kit unlocks after Approve on this exact version.
      </p>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      {kit && (
        <div className="card grid">
          <p>Approved version {kit.version}</p>
          <p>{kit.caption}</p>
          <p className="muted">{kit.hashtags}</p>
          <div className="row">
            <a className="btn" href={kit.downloads.video}>
              Download video
            </a>
            <a className="btn secondary" href={kit.downloads.caption}>
              Caption text
            </a>
            <a className="btn secondary" href={kit.downloads.hashtags}>
              Hashtags
            </a>
          </div>
        </div>
      )}
      <p style={{ marginTop: 16 }}>
        <Link href="/app/review">Back to review queue</Link>
      </p>
    </div>
  );
}
