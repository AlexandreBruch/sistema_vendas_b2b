import { useState, useRef, useEffect } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface MultiSelectProps {
  options: string[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  className?: string;
}

export default function MultiSelect({ options, selected, onChange, placeholder, className }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  const label =
    selected.length === 0
      ? placeholder
      : selected.length === 1
      ? selected[0]
      : `${selected.length} selecionados`;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between gap-1.5 h-8 px-3 rounded-md border border-border bg-background text-xs text-left w-full min-w-[120px] hover:bg-accent transition-colors"
      >
        <span className={cn("truncate", selected.length === 0 ? "text-muted-foreground" : "text-foreground")}>
          {label}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {selected.length > 0 && (
            <span
              onClick={clear}
              className="flex items-center justify-center w-4 h-4 rounded-full bg-primary/20 text-primary hover:bg-primary/40 transition-colors"
            >
              <X className="w-2.5 h-2.5" />
            </span>
          )}
          <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
        </div>
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 min-w-full max-w-[280px] max-h-[260px] overflow-y-auto rounded-md border border-border bg-popover shadow-lg py-1">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">Sem opções</div>
          ) : (
            options.map((opt) => {
              const isSelected = selected.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggle(opt)}
                  className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-left hover:bg-accent transition-colors"
                >
                  <div className={cn(
                    "flex items-center justify-center w-3.5 h-3.5 rounded border shrink-0 transition-colors",
                    isSelected ? "bg-primary border-primary" : "border-border bg-transparent"
                  )}>
                    {isSelected && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
                  </div>
                  <span className={cn("truncate", isSelected ? "text-foreground font-medium" : "text-muted-foreground")}>
                    {opt}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
