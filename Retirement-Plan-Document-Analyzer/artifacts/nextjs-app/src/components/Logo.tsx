// OneDigital wordmark used in the app shell. Uses the official logo asset
// from /public/brand/onedigital-logo.png.
import Image from "next/image";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <Image
        src="/brand/onedigital-logo.png"
        alt="OneDigital"
        width={180}
        height={36}
        priority
        className="h-8 w-auto"
      />
      <span
        className="hidden md:inline-block pl-3 ml-1 border-l border-warm-white text-[11px] uppercase tracking-[0.14em] text-blue-light font-semibold leading-tight"
      >
        Plan Document
        <br />
        Analyzer
      </span>
    </div>
  );
}
