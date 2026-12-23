const foundations = [
  { value: "World-space", label: "camera and grid" },
  { value: "Local-first", label: "project files" },
  { value: "Open", label: "export formats" },
  { value: "Web + desktop", label: "one editor" },
];

export function Strip() {
  return (
    <section className="lp-strip" aria-label="Product foundations">
      <div className="lp-wrap">
        <ul>
          {foundations.map((item) => (
            <li key={item.value}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
