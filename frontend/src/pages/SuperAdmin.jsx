import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, useAuth, fmtDate } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LogOut, Building2 } from "lucide-react";
import { toast } from "sonner";

export default function SuperAdmin() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [stats, setStats] = useState(null);
  const [companies, setCompanies] = useState([]);

  useEffect(() => {
    if (user?.role !== "super_admin") { nav("/app"); return; }
    api.get("/super-admin/stats").then(r => setStats(r.data));
    api.get("/super-admin/companies").then(r => setCompanies(r.data));
  }, [user]);

  async function suspend(id) {
    try { await api.post(`/super-admin/companies/${id}/suspend`); toast.success("Suspended"); api.get("/super-admin/companies").then(r => setCompanies(r.data)); }
    catch { toast.error("Failed"); }
  }
  async function activate(id) {
    try { await api.post(`/super-admin/companies/${id}/activate`); toast.success("Activated"); api.get("/super-admin/companies").then(r => setCompanies(r.data)); }
    catch { toast.error("Failed"); }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <nav className="border-b border-zinc-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3"><span className="font-display text-lg">eventOS</span><span className="text-xs px-2 py-0.5 rounded-full bg-zinc-950 text-white">SUPER ADMIN</span></div>
          <Button variant="ghost" onClick={async()=>{await logout(); nav("/login");}}><LogOut className="w-4 h-4 mr-1" /> Sign out</Button>
        </div>
      </nav>
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        <div>
          <h1 className="font-display text-3xl tracking-tight mb-1" data-testid="super-title">Platform overview</h1>
          <p className="text-sm text-zinc-500">All tenants, all metrics, system-wide.</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-zinc-200 border border-zinc-200">
          {[
            ["Companies", stats?.total_companies],
            ["Active", stats?.active_companies],
            ["Users", stats?.total_users],
            ["Bookings", stats?.total_bookings],
          ].map(([l,v], i) => <div key={i} className="bg-white p-6"><p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">{l}</p><p className="font-display text-3xl">{v ?? "—"}</p></div>)}
        </div>
        <div className="border border-zinc-200 rounded-md bg-white">
          <div className="p-6 border-b border-zinc-200 flex items-center gap-2"><Building2 className="w-4 h-4" /><h2 className="font-display text-lg">Companies</h2></div>
          <table className="w-full text-sm">
            <thead><tr className="text-xs uppercase text-zinc-500 border-b">
              <th className="text-left px-4 py-3">Name</th><th className="text-left px-4 py-3">Email</th><th className="text-left px-4 py-3">Users</th>
              <th className="text-left px-4 py-3">Bookings</th><th className="text-left px-4 py-3">Status</th><th className="text-left px-4 py-3">Created</th><th></th>
            </tr></thead>
            <tbody>
              {companies.map(c => (
                <tr key={c.id} className="border-b border-zinc-100" data-testid={`sa-company-${c.id}`}>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-zinc-600">{c.email}</td>
                  <td className="px-4 py-3 font-mono">{c.users_count}</td>
                  <td className="px-4 py-3 font-mono">{c.bookings_count}</td>
                  <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${c.subscription_status==="active"?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{c.subscription_status}</span></td>
                  <td className="px-4 py-3 text-xs text-zinc-500">{fmtDate(c.created_at)}</td>
                  <td className="px-4 py-3">{c.subscription_status==="active"
                    ? <Button size="sm" variant="outline" onClick={()=>suspend(c.id)}>Suspend</Button>
                    : <Button size="sm" variant="outline" onClick={()=>activate(c.id)}>Activate</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
