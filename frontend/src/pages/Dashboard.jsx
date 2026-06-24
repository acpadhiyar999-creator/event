import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtMoney, fmtDate } from "@/lib/auth";
import { PageHeader, StatusBadge } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Calendar, Wallet, FileCheck, Users, Clock } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, LineChart, Line } from "recharts";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get("/dashboard/stats").then(r => setStats(r.data)).catch(() => {}); }, []);

  const kpis = [
    { label: "Today's events", value: stats?.totals.today_count ?? "—", icon: Clock, test: "kpi-today" },
    { label: "Bookings this month", value: stats?.totals.bookings_month ?? "—", icon: Calendar, test: "kpi-bookings" },
    { label: "Revenue this month", value: stats ? fmtMoney(stats.totals.revenue_month) : "—", icon: Wallet, test: "kpi-revenue" },
    { label: "Pending approvals", value: stats?.totals.pending_approvals ?? "—", icon: FileCheck, test: "kpi-pending" },
  ];

  return (
    <div data-testid="dashboard-page">
      <PageHeader title="Dashboard" description="An at-a-glance view of your operation."
        actions={<Link to="/app/bookings/new"><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="dash-new-booking">+ New booking</Button></Link>} />
      <div className="p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-200 border border-zinc-200">
          {kpis.map((k, i) => (
            <div key={i} className="bg-white p-6" data-testid={k.test}>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs uppercase tracking-[0.1em] text-zinc-500">{k.label}</span>
                <k.icon className="w-4 h-4 text-zinc-400" strokeWidth={1.5} />
              </div>
              <p className="font-display text-3xl tracking-tight">{k.value}</p>
            </div>
          ))}
        </div>

        {(stats?.today_events?.length || 0) > 0 && (
          <div className="border border-zinc-200 rounded-md">
            <div className="p-6 border-b border-zinc-200"><h3 className="font-display text-lg">Today's events</h3></div>
            <table className="w-full text-sm">
              <tbody>
                {stats.today_events.map(b => (
                  <tr key={b.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                    <td className="px-6 py-3 font-mono text-xs">{b.start_time}</td>
                    <td className="px-6 py-3"><Link to={`/app/bookings/${b.id}`} className="font-medium hover:underline">{b.event_type_name}</Link></td>
                    <td className="px-6 py-3 text-zinc-600">{b.client_name}</td>
                    <td className="px-6 py-3 text-zinc-500 truncate max-w-xs">{b.location}</td>
                    <td className="px-6 py-3"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 border border-zinc-200 rounded-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display text-lg">Revenue trend</h3>
              <span className="text-xs text-zinc-500 font-mono">LAST 6 MONTHS</span>
            </div>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={stats?.revenue_chart || []}>
                <XAxis dataKey="month" stroke="#a1a1aa" fontSize={11} />
                <YAxis stroke="#a1a1aa" fontSize={11} />
                <Tooltip contentStyle={{ background: "#0a0a0a", border: "none", borderRadius: 6, color: "white", fontSize: 12 }} />
                <Line type="monotone" dataKey="revenue" stroke="#0a0a0a" strokeWidth={2} dot={{ fill: "#0a0a0a", r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="border border-zinc-200 rounded-md p-6">
            <h3 className="font-display text-lg mb-6">Top event types</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats?.event_type_chart || []} layout="vertical">
                <XAxis type="number" stroke="#a1a1aa" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#a1a1aa" fontSize={11} width={100} />
                <Tooltip />
                <Bar dataKey="count" fill="#0a0a0a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-zinc-200 rounded-md">
          <div className="flex items-center justify-between p-6 border-b border-zinc-200">
            <h3 className="font-display text-lg">Upcoming this month <span className="text-xs text-zinc-500 ml-2">({stats?.upcoming?.length || 0} of max 20)</span></h3>
            <Link to="/app/bookings" className="text-xs font-medium flex items-center gap-1">View all <ArrowUpRight className="w-3 h-3" /></Link>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200">
              <th className="text-left px-6 py-3 font-medium">Event</th>
              <th className="text-left px-6 py-3 font-medium">Client</th>
              <th className="text-left px-6 py-3 font-medium">Date</th>
              <th className="text-left px-6 py-3 font-medium">Status</th>
            </tr></thead>
            <tbody>
              {(stats?.upcoming || []).map(b => (
                <tr key={b.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                  <td className="px-6 py-4"><Link to={`/app/bookings/${b.id}`} className="font-medium hover:underline" data-testid={`upcoming-${b.id}`}>{b.event_type_name}</Link></td>
                  <td className="px-6 py-4 text-zinc-600">{b.client_name}</td>
                  <td className="px-6 py-4 font-mono text-xs">{fmtDate(b.event_date)} • {b.start_time}</td>
                  <td className="px-6 py-4"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
              {(stats?.upcoming || []).length === 0 && <tr><td colSpan={4} className="p-12 text-center text-sm text-zinc-500">No upcoming bookings this month.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
