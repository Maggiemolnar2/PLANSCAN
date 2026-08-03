// Wrapper around Material Symbols Rounded (loaded via stylesheet in layout.tsx).
// Use the icon name from https://fonts.google.com/icons (rounded variant).
//
// Per brand guide: filled by default, weight 400, sized to match adjacent text.
import * as React from "react";

interface MaterialIconProps extends React.HTMLAttributes<HTMLSpanElement> {
  name: string;
  size?: number;
  filled?: boolean;
}

export function MaterialIcon({
  name,
  size = 20,
  filled = true,
  className = "",
  style,
  ...rest
}: MaterialIconProps) {
  return (
    <span
      aria-hidden
      className={`material-symbols-rounded select-none ${className}`}
      style={{
        fontSize: size,
        lineHeight: 1,
        fontVariationSettings: `"FILL" ${filled ? 1 : 0}, "wght" 400, "GRAD" 0, "opsz" 24`,
        ...style,
      }}
      {...rest}
    >
      {name}
    </span>
  );
}
