type Props = { size?: number; className?: string; title?: string };

/** Circular mountain emblem from the reference design. */
export function LogoMark({ size = 46, className = "lg", title }: Props) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <circle cx="50" cy="50" r="46" fill="#F6F7F5" stroke="#1F4D3F" strokeWidth="7" />
      <path d="M12 68 L38 34 L54 55 L67 41 L88 68 A44 44 0 0 1 12 68 Z" fill="#1F4D3F" />
      <path d="M38 34 L45 45 L39 50 L33 43 Z" fill="#F6F7F5" />
    </svg>
  );
}
