import React from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, GraduationCap, Calendar, Map, Bookmark, Plug, User, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Image } from "@/components/ui/image";
import ThemeToggle from "@/components/ThemeToggle";

const LOGO_URL = "https://media.base44.com/images/public/6ac9da62233ec473001b2def/6488b3e2f_image.png";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/schedule", label: "Schedule", icon: GraduationCap },
  { to: "/calendar", label: "Calendar", icon: Calendar },
  { to: "/map", label: "Map", icon: Map },
  { to: "/saved", label: "Saved", icon: Bookmark },
  { to: "/sources", label: "Sources", icon: Plug },
  { to: "/profile", label: "Profile", icon: User },
];

export default function Layout({ children }) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-black shrink-0">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white overflow-hidden shrink-0">
              <Image src={LOGO_URL} fittingType="fit" className="w-full h-full" />
            </div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">SlugLine</p>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={() => navigate("/import")}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Import announcement
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-30 bg-white dark:bg-black border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white overflow-hidden shrink-0">
              <Image src={LOGO_URL} fittingType="fit" className="w-full h-full" />
            </div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">SlugLine</span>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
            >
              <Plus className={cn("w-5 h-5 transition-transform", mobileOpen && "rotate-45")} />
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="px-3 pb-3 space-y-0.5 border-t border-slate-200 dark:border-slate-800 pt-2">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium",
                  isActive
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-slate-600 dark:text-slate-400"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            ))}
            <button
              onClick={() => { setMobileOpen(false); navigate("/import"); }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400"
            >
              <Plus className="w-4 h-4" />
              Import announcement
            </button>
          </nav>
        )}
      </div>

      <main className="flex-1 min-w-0 pt-14 md:pt-0 relative">
        <div className="absolute top-4 right-4 sm:right-6 z-20 hidden md:block">
          <ThemeToggle />
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
          {children || <Outlet />}
        </div>
      </main>
    </div>
  );
}