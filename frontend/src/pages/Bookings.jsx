import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate } from "@/lib/auth";
import { PageHeader, StatusBadge, EmptyState } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search } from "lucide-react";

export default function Bookings() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api.get("/bookings").then(r => setItems(r.data)); }, []);
  const filtered = items.filter(b => !q || (b.client?.name || "").toLowerCase().includes(q.toLowerCase()) || (b.event_type?.name || "").toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader title="Bookings" description="All events scheduled across your team."
        actions={<Link to="/app/bookings/new"><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="new-booking-btn"><Plus className="w-4 h-4 mr-1" />New booking</Button></Link>} />
      <div className="p-8 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400" />
          <Input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by client or event…" className="pl-9" data-testid="booking-search" />
        </div>
        {filtered.length === 0 ? (
          <EmptyState title="No bookings yet" description="Create your first booking to get started."
            action={<Link to="/app/bookings/new"><Button className="bg-zinc-950 hover:bg-zinc-800">Create booking</Button></Link>} />
        ) : (
          <div className="border border-zinc-200 rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200 bg-zinc-50">
                <th className="text-left px-4 py-3 font-medium">Event</th>
                <th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Location</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
              </tr></thead>
              <tbody>
                {filtered.map(b => (
                  <tr key={b.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                    <td className="px-4 py-4"><Link to={`/app/bookings/${b.id}`} className="font-medium hover:underline" data-testid={`booking-row-${b.id}`}>{b.event_type?.name}</Link></td>
                    <td className="px-4 py-4 text-zinc-600">{b.client?.name}</td>
                    <td className="px-4 py-4 font-mono text-xs">{fmtDate(b.event_date)} • {b.start_time}</td>
                    <td className="px-4 py-4 text-zinc-600 truncate max-w-xs">{b.location}</td>
                    <td className="px-4 py-4"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
