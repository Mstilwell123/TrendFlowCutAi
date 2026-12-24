"use client";

import { useEffect, useState } from "react";

type Providers = {
  transcription: { provider: string; mode: string };
  silence: { provider: string; mode: string; fallback: string };
  retake: { provider: string; mode: string };
  render: { provider: string; mode: string };
  billing: string;
};

export function ProviderBanner() {
  const [providers, setProviders] = useState<Providers | null>(null);

  useEffect(() => {
    fetch("/api/providers")
      .then((response) => response.json())
      .then(setProviders)
      .catch(() => undefined);
  }, []);

  if (!providers) return null;

  return (
    <div className="banner">
      <div className="pill">
        Transcription: <strong>{providers.transcription.provider}</strong> (
        {providers.transcription.mode})
      </div>
      <div className="pill">
        Silence: <strong>{providers.silence.provider}</strong>
      </div>
      <div className="pill">
        Retakes: <strong>{providers.retake.provider}</strong> ({providers.retake.mode})
      </div>
      <div className="pill">
        Render: <strong>{providers.render.provider}</strong>
      </div>
    </div>
  );
}
