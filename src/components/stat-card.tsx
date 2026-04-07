import { ReactNode } from "react";

interface StatCardProps {
  icon?: ReactNode;
  label: string;
  value: string | number;
  change?: {
    value: number;
    direction: "up" | "down";
  };
  trend?: "up" | "down" | "stable";
}

export default function StatCard({
  icon,
  label,
  value,
  change,
  trend,
}: StatCardProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-600">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          {change && (
            <p className="mt-2 text-sm font-medium">
              <span
                className={
                  change.direction === "up"
                    ? "text-green-600"
                    : "text-red-600"
                }
              >
                {change.direction === "up" ? "+" : "-"}
                {Math.abs(change.value)}%
              </span>
              <span className="text-slate-600 ml-1">vs last month</span>
            </p>
          )}
        </div>
        {icon && (
          <div className="flex-shrink-0 text-indigo-600 opacity-70">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
