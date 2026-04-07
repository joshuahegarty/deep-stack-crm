interface BadgeProps {
  variant?: "success" | "warning" | "error" | "info" | "neutral";
  children: React.ReactNode;
  size?: "sm" | "md";
}

const variantStyles = {
  success:
    "bg-green-100 text-green-800 border border-green-200",
  warning:
    "bg-amber-100 text-amber-800 border border-amber-200",
  error: "bg-red-100 text-red-800 border border-red-200",
  info: "bg-indigo-100 text-indigo-800 border border-indigo-200",
  neutral:
    "bg-slate-100 text-slate-800 border border-slate-200",
};

const sizeStyles = {
  sm: "px-2 py-1 text-xs font-medium rounded",
  md: "px-3 py-1.5 text-sm font-medium rounded-md",
};

export default function Badge({
  variant = "neutral",
  children,
  size = "md",
}: BadgeProps) {
  return (
    <span className={`inline-block ${variantStyles[variant]} ${sizeStyles[size]}`}>
      {children}
    </span>
  );
}
