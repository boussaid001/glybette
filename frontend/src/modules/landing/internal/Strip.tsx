const items = [
  "Infinite canvas",
  "Pixel precision",
  "Offline-first",
  "Web & desktop",
  "Gesture-smart tools",
  "Open formats",
];

export function Strip() {
  const row = items.map((t) => <span key={t}>{t}</span>);
  return (
    <div className="lp-strip" aria-hidden="true">
      <div className="lp-strip-track">
        {row}
        {row}
      </div>
    </div>
  );
}
