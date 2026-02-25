import { cn } from "@/lib/utils";

interface BrutalCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  hoverEffect?: boolean;
}

export function BrutalCard({ children, className, hoverEffect = false, ...props }: BrutalCardProps) {
  return (
    <div
      className={cn(
        "bg-card text-card-foreground border-2 border-border p-6",
        "shadow-[4px_4px_0px_0px_hsl(var(--border))]",
        hoverEffect && "transition-all duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_hsl(var(--border))] active:translate-y-1 active:shadow-[2px_2px_0px_0px_hsl(var(--border))]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function BrutalButton({ children, className, variant = "primary", ...props }: any) {
    const variants = {
        primary: "bg-primary text-white hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "bg-transparent text-foreground border-border hover:bg-secondary/30",
    }
    
    return (
        <button 
            className={cn(
                "font-bold py-3 px-6 border-2 border-border shadow-[4px_4px_0px_0px_hsl(var(--border))] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_hsl(var(--border))] transition-all",
                variants[variant as keyof typeof variants],
                className
            )}
            {...props}
        >
            {children}
        </button>
    )
}
