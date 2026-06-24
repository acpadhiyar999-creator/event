import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { LayoutDashboard, Calendar, Users, FileText, Settings as SettingsIcon, Activity, LogOut, ChevronDown, User as UserIcon, Menu } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const NAV = [
  { to: "/app", icon: LayoutDashboard, label: "Dashboard", end: true, testId: "nav-dashboard" },
  { to: "/app/bookings", icon: Calendar, label: "Bookings", testId: "nav-bookings" },
  { to: "/app/clients", icon: Users, label: "Clients", testId: "nav-clients" },
  { to: "/app/invoices", icon: FileText, label: "Invoices", testId: "nav-invoices" },
  { to: "/app/activity", icon: Activity, label: "Activity", testId: "nav-activity" },
  { to: "/app/settings", icon: SettingsIcon, label: "Settings", testId: "nav-settings" },
];

function SidebarContent({ onNav }) {
  const { user, company, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="flex flex-col h-full">
      <Link to="/app" className="h-16 px-6 flex items-center border-b border-zinc-200 font-display text-lg" data-testid="shell-brand" onClick={onNav}>eventOS</Link>
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {NAV.map(item => (
          <NavLink key={item.to} to={item.to} end={item.end} data-testid={item.testId} onClick={onNav}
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
            <DropdownMenuItem onClick={()=>{nav("/app/profile"); onNav && onNav();}} data-testid="menu-profile"><UserIcon className="w-4 h-4 mr-2" /> Profile</DropdownMenuItem>
            {user?.role === "admin" && <DropdownMenuItem onClick={()=>{nav("/app/subscription"); onNav && onNav();}} data-testid="menu-subscription">Subscription</DropdownMenuItem>}
            <DropdownMenuItem onClick={async()=>{await logout(); nav("/login");}} data-testid="logout-btn"><LogOut className="w-4 h-4 mr-2" /> Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export default function AppShell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen flex bg-white">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 border-r border-zinc-200 flex-col fixed inset-y-0 bg-white z-30">
        <SidebarContent />
      </aside>
      {/* Mobile top bar */}
      <header className="lg:hidden h-14 border-b border-zinc-200 fixed top-0 inset-x-0 bg-white z-30 flex items-center justify-between px-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button data-testid="mobile-menu-btn"><Menu className="w-5 h-5" /></button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SidebarContent onNav={()=>setOpen(false)} />
          </SheetContent>
        </Sheet>
        <Link to="/app" className="font-display text-base">eventOS</Link>
        <div className="w-6" />
      </header>
      <main className="flex-1 lg:ml-64 min-h-screen pt-14 lg:pt-0">
        <Outlet />
      </main>
    </div>
  );
}
