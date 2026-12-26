function Line({ children }: { children: React.ReactNode }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const BackIcon = () => (
  <Line>
    <path d="M15 5l-7 7 7 7" />
  </Line>
);

export const CheckIcon = () => (
  <Line>
    <path d="M4 12l6 6L20 6" />
  </Line>
);

export const CameraIcon = () => (
  <Line>
    <rect x="3" y="6" width="12" height="12" rx="3" />
    <path d="M15 11l6-4v10l-6-4z" />
  </Line>
);

export const BarsIcon = () => (
  <Line>
    <path d="M5 20v-7M12 20V5M19 20v-10" />
  </Line>
);

export const PersonIcon = () => (
  <Line>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
  </Line>
);
