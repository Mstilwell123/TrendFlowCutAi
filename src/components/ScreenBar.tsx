import Link from "next/link";
import { BackIcon } from "@/components/Icons";

export function ScreenBar({ title, back }: { title: string; back: string }) {
  return (
    <div className="backdrop-bar">
      <Link href={back} aria-label="Go back">
        <BackIcon />
      </Link>
      <span>{title}</span>
    </div>
  );
}

export function EmptyScreen({ title, text }: { title: string; text?: string }) {
  return (
    <div className="screen">
      <div className="backdrop">
        <h1 className="big-title">{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      <div className="sheet">
        <Link className="main-button" href="/app">
          Make a video
        </Link>
      </div>
    </div>
  );
}
