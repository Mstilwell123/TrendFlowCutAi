export function SellerScene() {
  return (
    <svg
      viewBox="0 0 358 400"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A seller smiling and holding up a jar"
    >
      <defs>
        <linearGradient id="scene-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--scene-1)" />
          <stop offset="1" stopColor="var(--scene-2)" />
        </linearGradient>
        <linearGradient id="scene-skin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c98a62" />
          <stop offset="1" stopColor="#a96b47" />
        </linearGradient>
      </defs>
      <rect width="358" height="400" fill="url(#scene-wall)" />
      <circle cx="58" cy="150" r="54" fill="var(--glow)" opacity="0.1" />
      <circle cx="58" cy="150" r="36" fill="none" stroke="var(--scene-ring)" strokeWidth="9" />
      <path d="M58 190v210" stroke="var(--scene-line)" strokeWidth="6" />
      <path d="M236 118h122v10H236z" fill="var(--scene-line)" />
      <rect x="254" y="78" width="26" height="40" rx="4" fill="#f2b84b" />
      <rect x="288" y="66" width="20" height="52" rx="4" fill="#eef6f3" />
      <path d="M332 118c-14-22-12-44 0-58 12 14 14 36 0 58z" fill="#1f6d52" />
      <path d="M112 178c-10-62 20-104 68-104s78 40 70 104c-3 28 6 46 12 62H100c8-18 14-36 12-62z" fill="#2b1a16" />
      <path d="M156 206h50v52h-50z" fill="#99603f" />
      <path d="M52 400c2-86 44-132 104-146 14 22 38 22 50 0 60 12 98 58 102 146z" fill="#f6f4ee" />
      <path d="M206 254c60 12 98 58 102 146h-60c0-60-14-108-42-146z" fill="#dcd8cc" />
      <path d="M134 152c0-36 18-56 47-56s47 20 47 56c0 40-20 72-47 72s-47-32-47-72z" fill="url(#scene-skin)" />
      <path d="M130 158c2-44 30-52 62-54 24 2 38 22 38 52-14-8-26-20-34-36-14 20-38 32-66 38z" fill="#2b1a16" />
      <circle cx="162" cy="162" r="4.5" fill="#1d120f" />
      <circle cx="201" cy="162" r="4.5" fill="#1d120f" />
      <path d="M164 190c10 12 25 12 35 0-8 3-27 3-35 0z" fill="#fff" />
      <path d="M308 400c4-40-4-74-22-104l-34 22 16 82z" fill="#f6f4ee" />
      <path d="M250 322c-8-20-6-44 6-56l40 4c8 16 6 38-6 54z" fill="#b87850" />
      <rect x="238" y="214" width="70" height="58" rx="10" fill="#ffcf3f" />
      <path d="M286 214h12a10 10 0 0 1 10 10v38a10 10 0 0 1-10 10h-12z" fill="#e2ab1c" />
      <rect x="234" y="198" width="78" height="20" rx="6" fill="#04211d" />
      <rect x="250" y="230" width="42" height="26" rx="4" fill="#fffdf4" />
      <path d="M258 239h26M258 247h17" stroke="#0f6b64" strokeWidth="3" />
      <path d="M244 268c14-8 46-6 58 4-2 9-8 14-18 14-18 2-34-4-40-18z" fill="#c98a62" />
      <path d="M112 160c-2-50 24-82 60-86-30 14-46 42-46 86z" fill="var(--glow)" opacity="0.55" />
      <path d="M52 400c2-86 44-132 104-146-46 24-78 66-84 146z" fill="var(--glow)" opacity="0.5" />
    </svg>
  );
}
