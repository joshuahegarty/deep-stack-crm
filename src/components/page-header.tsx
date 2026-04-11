import { ReactNode } from "react";

interface PageHeaderProps {
  title: string | ReactNode;
  subtitle?: string;
  action?: ReactNode;
  tabs?: ReactNode;
}

export default function PageHeader({
  title,
  subtitle,
  action,
  tabs,
}: PageHeaderProps) {
  return (
    <div className={`bg-white ${tabs ? "" : "border-b border-slate-200"}`}>
      <div className="px-8 py-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {typeof title === "string" ? (
              <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
            ) : (
              title
            )}
            {subtitle && (
              <p className="mt-1 text-base text-slate-600">{subtitle}</p>
            )}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      </div>
      {tabs && (
        <div className="px-8 border-b border-slate-200">
          {tabs}
        </div>
      )}
    </div>
  );
}
