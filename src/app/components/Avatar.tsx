// Dark circle with the first letter of the name, as in the profile
export function Avatar({ name, className }: { name: string; className: string }) {
  // Array.from keeps an emoji or other two-unit character whole
  const letter = (Array.from(name.trim())[0] ?? '').toUpperCase();
  return (
    <div className={`rounded-full bg-[#3b3b3b] flex items-center justify-center shrink-0 shadow-md ${className}`}>
      <span className="text-white font-semibold font-[Open_Sans] leading-none">{letter}</span>
    </div>
  );
}

// Generic person silhouette, for someone else's shelf: warm terracotta that goes with the wooden board
export function ProfileIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={`shrink-0 drop-shadow-sm ${className}`}>
      <defs>
        <linearGradient id="profile-icon-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3a586" />
          <stop offset="1" stopColor="#c0704f" />
        </linearGradient>
        <clipPath id="profile-icon-clip">
          <circle cx="20" cy="20" r="20" />
        </clipPath>
      </defs>
      <g clipPath="url(#profile-icon-clip)">
        <rect width="40" height="40" fill="url(#profile-icon-bg)" />
        <circle cx="20" cy="15.5" r="7" fill="#fff8ef" />
        <ellipse cx="20" cy="38" rx="14" ry="11" fill="#fff8ef" />
      </g>
    </svg>
  );
}
