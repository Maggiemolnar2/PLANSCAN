// Surface container with subtle shadow per brand guide.
// Pass `interactive` to add the deep-blue hover state used on listing tiles.
import * as React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({
  interactive = false,
  className = "",
  children,
  ...rest
}: CardProps) {
  const interactiveClasses = interactive
    ? "transition-colors duration-200 hover:bg-blue-deep hover:text-off-white cursor-pointer"
    : "";
  return (
    <div
      className={`bg-off-white shadow-sm rounded-lg p-6 ${interactiveClasses} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
