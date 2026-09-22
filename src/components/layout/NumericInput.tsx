// FIX BUG-ZERO-001: Input numérico que seleciona todo o conteúdo ao focar
import { forwardRef } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface NumericInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string;
}

export const NumericInput = forwardRef<HTMLInputElement, NumericInputProps>(
  ({ className, onFocus, ...props }, ref) => {
    return (
      <Input
        ref={ref}
        type="number"
        className={cn(className)}
        onFocus={(e) => {
          e.target.select();
          onFocus?.(e);
        }}
        {...props}
      />
    );
  }
);

NumericInput.displayName = "NumericInput";
