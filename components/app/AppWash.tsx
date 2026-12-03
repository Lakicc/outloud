/** Soft pastel wash behind the top of the screen, in the same family as the hero. */
export function AppWash() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[460px]"
      style={{
        opacity: "var(--wash-opacity)",
        maskImage: "linear-gradient(to bottom, black 35%, transparent)",
        WebkitMaskImage: "linear-gradient(to bottom, black 35%, transparent)",
      }}
    >
      <div
        className="absolute -left-[10%] -top-[30%] h-[120%] w-[65%] rounded-full opacity-80"
        style={{
          background: "radial-gradient(closest-side, #aab9f2, rgba(170,185,242,0))",
          filter: "blur(40px)",
          animation: "aurora 26s ease-in-out infinite",
        }}
      />
      <div
        className="absolute -right-[8%] -top-[10%] h-[100%] w-[55%] rounded-full opacity-70"
        style={{
          background: "radial-gradient(closest-side, #f5cbd6, rgba(245,203,214,0))",
          filter: "blur(40px)",
          animation: "aurora 32s ease-in-out infinite reverse",
        }}
      />
      <div
        className="absolute left-[30%] top-[5%] h-[80%] w-[45%] rounded-full opacity-60"
        style={{
          background: "radial-gradient(closest-side, #eadcf6, rgba(234,220,246,0))",
          filter: "blur(36px)",
        }}
      />
    </div>
  );
}
