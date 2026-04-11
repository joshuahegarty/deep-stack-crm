"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Users,
  Building2,
  TrendingUp,
  CheckSquare,
  BarChart3,
  Settings,
  LogOut,
  DoorOpen,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    href: "/contacts",
    label: "Contacts",
    icon: <Users className="w-5 h-5" />,
  },
  {
    href: "/companies",
    label: "Companies",
    icon: <Building2 className="w-5 h-5" />,
  },
  {
    href: "/deals",
    label: "Deals",
    icon: <TrendingUp className="w-5 h-5" />,
  },
  {
    href: "/activities",
    label: "Activities",
    icon: <CheckSquare className="w-5 h-5" />,
  },
  {
    href: "/sales-rooms",
    label: "Sales Rooms",
    icon: <DoorOpen className="w-5 h-5" />,
  },
  {
    href: "/reports",
    label: "Reports",
    icon: <BarChart3 className="w-5 h-5" />,
  },
  {
    href: "/settings",
    label: "Settings",
    icon: <Settings className="w-5 h-5" />,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const isAuthPage =
    pathname.startsWith("/login") || pathname.startsWith("/register");
  const isPublicRoom = pathname.startsWith("/r/");

  if (isAuthPage || isPublicRoom) {
    return null;
  }

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(href);
  };

  const user = session?.user;
  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "??";

  const roleBadge = user?.role === "ADMIN"
    ? "bg-red-500/20 text-red-300"
    : user?.role === "MANAGER"
      ? "bg-amber-500/20 text-amber-300"
      : "bg-indigo-500/20 text-indigo-300";

  const roleLabel = user?.role === "ADMIN" ? "Admin" : user?.role === "MANAGER" ? "Manager" : "Member";

  // Only show Settings for ADMIN and MANAGER roles
  const filteredNavItems = navItems.filter((item) => {
    if (item.href === "/settings" && user?.role === "MEMBER") return false;
    if (item.href === "/reports" && user?.role === "MEMBER") return false;
    return true;
  });

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="p-6 border-b border-slate-800">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold">
            D
          </div>
          <span className="font-bold text-lg">Deep CRM</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2">
        {filteredNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              isActive(item.href)
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            {item.icon}
            <span className="font-medium">{item.label}</span>
          </Link>
        ))}
      </nav>

      {/* User Section */}
      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.name || "Loading..."}</p>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${roleBadge}`}>
                {roleLabel}
              </span>
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="text-slate-500 hover:text-white transition-colors p-1"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
