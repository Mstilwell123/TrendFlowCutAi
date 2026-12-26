"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ColorPicker } from "@/components/ColorPicker";
import { CheckIcon } from "@/components/Icons";
import { PLACES, api, errorText } from "@/lib/client/batch";

type Connection = { id: string; name: string; connected: boolean };

const USES: Record<string, string> = {
  "grok-bot": "Writes your posts",
  kalodata: "Shows what’s selling",
  bulkpublish: "Posts to your places",
  heygen: "Other languages",
  opusclip: "Shortens long videos",
  everygen: "Makes extra scenes",
};

export default function SettingsPage() {
  const [tools, setTools] = useState<Connection[]>([]);
  const [sending, setSending] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ connections: Connection[]; sending: { enabled: boolean } }>("/api/connections")
      .then((payload) => {
        setTools(payload.connections);
        setSending(payload.sending.enabled);
      })
      .catch((failure) => setError(errorText(failure)));
  }, []);

  return (
    <div className="screen">
      <div className="backdrop">
        <h1 className="big-title">Settings</h1>
        <p>Make it yours.</p>
      </div>
      <div className="sheet">
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}
        <h2 style={{ marginTop: 0 }}>Pick your colors</h2>
        <ColorPicker />

        <h2>Where your videos go</h2>
        <p className="quiet">{PLACES.map((place) => place.name).join(", ")}.</p>
        {sending === false ? (
          <p className="notice">
            Posting for you isn’t switched on yet. For now, we make the video and the words, and you
            post them yourself.
          </p>
        ) : null}

        <button
          className="soft-button"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide helpers" : "Extra helpers"}
        </button>
        {open ? (
          <>
            <p className="quiet">
              You don’t need these to start. If you use one, you pay for it yourself.
            </p>
            <div>
              {tools.map((tool) => (
                <div className="status-row" key={tool.id} data-testid={`connection-${tool.id}`}>
                  <span>
                    <strong>{tool.name}</strong>
                    <small>{USES[tool.id]}</small>
                  </span>
                  {tool.connected ? (
                    <span className="good">
                      Set up <CheckIcon />
                    </span>
                  ) : (
                    <span className="small-note">Not set up</span>
                  )}
                </div>
              ))}
            </div>
            <p className="small-note">
              The person who runs TrendFlow for you sets these up. You can’t sign in to them here yet.
            </p>
            <Link className="soft-button" href="/app/learn">
              Kalodata lessons
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
