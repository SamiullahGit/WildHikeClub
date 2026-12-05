import { forwardRef, type SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean };

/**
 * The international "universal access" symbol (person with open arms in a
 * circle), drawn in the same 24px line style as the Lucide icons used
 * across the site so it sits naturally next to them.
 */
export const UniversalAccessIcon = forwardRef<SVGSVGElement, Props>(function UniversalAccessIcon(
  { size = 24, strokeWidth = 2, absoluteStrokeWidth: _abs, ...props },
  ref,
) {
  void _abs;
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="6.9" r="1.35" fill="currentColor" stroke="none" />
      <path d="M7 9.6 12 10.6 17 9.6" />
      <path d="M12 10.6v3.6" />
      <path d="M9.6 18.2 12 14.2l2.4 4" />
    </svg>
  );
});
