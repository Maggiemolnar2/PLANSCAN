// Form input with brand styling per OneDigital brand guide.
// Use <TextInput> for single-line and <TextArea> for multiline.
import * as React from "react";

const baseInput =
  "w-full rounded-md border border-muted-neutral/30 bg-off-white px-3 py-2.5 text-sm text-dark-neutral placeholder:text-muted-neutral/70 focus:outline-none focus:border-blue-dark focus:ring-1 focus:ring-blue-dark transition-colors disabled:bg-warm-white disabled:cursor-not-allowed";

export const TextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function TextInput({ className = "", ...rest }, ref) {
  return <input ref={ref} className={`${baseInput} ${className}`} {...rest} />;
});

export const TextArea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function TextArea({ className = "", rows = 2, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`${baseInput} resize-y leading-snug ${className}`}
      {...rest}
    />
  );
});
