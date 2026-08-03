// Three-tier button per OneDigital brand guide: primary, secondary, tertiary.
// Use at most one primary button per screen.
//
// Use `Button` for actions (onClick / form submit) and `LinkButton` for
// navigation, so we never nest a <button> inside a <Link>'s <a>.
import * as React from "react";
import Link from "next/link";

type Variant = "primary" | "secondary" | "tertiary";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-dark focus-visible:ring-offset-2 focus-visible:ring-offset-off-white";

const styles: Record<Variant, string> = {
  primary:
    "bg-blue-dark text-off-white px-6 py-3 rounded-md hover:bg-blue-deep text-base",
  secondary:
    "bg-transparent border-[1.5px] border-blue-dark text-blue-dark px-6 py-3 rounded-md hover:bg-blue-dark hover:text-off-white text-base",
  tertiary:
    "bg-transparent text-blue-dark px-2 py-1 hover:underline text-base",
};

function classesFor(variant: Variant) {
  return `${base} ${styles[variant]}`;
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button className={`${classesFor(variant)} ${className}`} {...rest}>
      {children}
      {variant === "tertiary" && <span aria-hidden>→</span>}
    </button>
  );
}

interface LinkButtonProps extends React.ComponentPropsWithoutRef<typeof Link> {
  variant?: Variant;
}

export function LinkButton({
  variant = "primary",
  className = "",
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link className={`${classesFor(variant)} ${className}`} {...rest}>
      {children}
      {variant === "tertiary" && <span aria-hidden>→</span>}
    </Link>
  );
}
