import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { LayoutDashboard, Calendar, Users, FileText, Settings as SettingsIcon, Activity, LogOut, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const NAV = [
  { to: "/app", icon: LayoutDashboard, label: "Dashboard", end: true, testId: "nav-dashboard" },
  { to: "/app/bookings", icon: Calendar, label: "Bookings", testId: "nav-bookings" },
  { to: "/app/clients", icon: Users, label: "Clients", testId: "nav-clients" },
  { to: "/app/invoices", icon: FileText, label: "Invoices", testId: "nav-invoices" },
  { to: "/app/activity", icon: Activity, label: "Activity", testId: "nav-activity" },
  { to: "/app/settings", icon: SettingsIcon, label: "Settings", testId: "nav-settings" },
];

export default function AppShell() {
  const { user, company, logout } = useAuth();
  const nav = useNavigate();

  return (
    <div className="min-h-screen flex bg-white">
      <aside className="w-64 border-r border-zinc-200 flex flex-col fixed inset-y-0 bg-white z-30">
        <Link to="/app" className="h-16 px-6 flex items-center border-b border-zinc-200 font-display text-lg" data-testid="shell-brand">eventOS</Link>
        <nav className="flex-1 py-4 px-3 space-y-1">
          {NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} data-testid={item.testId}
              className={({isActive}) => `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${isActive?"bg-zinc-100 text-zinc-950 font-medium":"text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"}`}>
              <item.icon className="w-4 h-4" strokeWidth={1.5} />{item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-zinc-200">
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full" data-testid="user-menu">
              <div className="flex items-center gap-3 p-2 rounded-md hover:bg-zinc-50">
                <div className="w-8 h-8 rounded-full bg-zinc-950 text-white flex items-center justify-center text-xs font-medium">
                  {(user?.first_name?.[0] || "U")}{(user?.last_name?.[0] || "")}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs font-medium truncate">{user?.first_name} {user?.last_name}</p>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider">{user?.role}</p>
                </div>
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="p-2 text-xs text-zinc-500"><b className="block text-zinc-900">{company?.name}</b>{user?.email}</div>
              <DropdownMenuItem onClick={async()=>{await logout(); nav("/login");}} data-testid="logout-btn"><LogOut className="w-4 h-4 mr-2" /> Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
      <main className="flex-1 ml-64 min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
