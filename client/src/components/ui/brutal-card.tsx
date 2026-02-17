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
        "bg-white border-2 border-black p-6",
        "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]",
        hoverEffect && "transition-all duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]",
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
        secondary: "bg-white text-black hover:bg-gray-100",
        outline: "bg-transparent text-black border-black",
    }
    
    return (
        <button 
            className={cn(
                "font-bold py-3 px-6 border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-[2px] active:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all",
                variants[variant as keyof typeof variants],
                className
            )}
            {...props}
        >
            {children}
        </button>
    )
}
