type Props = { size?: number; className?: string; title?: string };

/** The club's circular emblem (public/logo-*.png, cropped from the original artwork). */
export function LogoMark({ size = 46, className = "lg", title }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={size > 96 ? "/logo-512.png" : "/logo-192.png"}
      srcSet={size > 96 ? undefined : "/logo-192.png 1x, /logo-512.png 3x"}
      width={size}
      height={size}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      decoding="async"
    />
  );
}
