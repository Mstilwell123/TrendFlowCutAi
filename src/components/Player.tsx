"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { skipCutTime } from "@/lib/edit/liveCut";
import type { EditSegment } from "@/lib/edit/types";

/** Give it the original video plus segments and it skips the cuts while it plays. */
export function Player({
  src,
  segments,
  small,
  children,
}: {
  src: string;
  segments?: EditSegment[];
  small?: boolean;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => setPlaying(false), [src]);

  function skip() {
    const node = ref.current;
    if (!node || !segments) return;
    const next = skipCutTime(node.currentTime, segments, "after");
    if (next === node.currentTime) return;
    if (next >= node.duration - 0.05) node.pause();
    else node.currentTime = next;
  }

  return (
    <div className={`player${small ? " small" : ""}`}>
      <video
        ref={ref}
        src={`${src}#t=0.1`}
        playsInline
        preload="metadata"
        onTimeUpdate={skip}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {children}
      <button
        type="button"
        className="play"
        data-playing={playing}
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => {
          const node = ref.current;
          if (!node) return;
          if (playing) node.pause();
          else void node.play().catch(() => undefined);
        }}
      >
        <span>
          <svg width="30" height="30" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M6 2l12 8-12 8z"} />
          </svg>
        </span>
      </button>
    </div>
  );
}
