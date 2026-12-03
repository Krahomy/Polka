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
