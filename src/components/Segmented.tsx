export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { id: T; label: string; disabled?: boolean; title?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} aria-pressed={value === o.id} disabled={o.disabled} title={o.title} onClick={() => !o.disabled && onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
