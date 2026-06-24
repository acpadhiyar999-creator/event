import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate } from "@/lib/auth";
import { PageHeader, StatusBadge, EmptyState } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Pagination, { usePaged } from "@/components/Pagination";
import { Plus, Search, ChevronLeft, ChevronRight, LayoutList, CalendarDays } from "lucide-react";

function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }

function CalendarView({ items }) {
  const [cursor, setCursor] = useState(new Date());
  const start = startOfMonth(cursor);
  const end = endOfMonth(cursor);
  const startWeekday = start.getDay();
  const daysInMonth = end.getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
  const today = new Date(); today.setHours(0,0,0,0);

  const byDate = useMemo(() => {
    const m = {};
    items.forEach(b => { (m[b.event_date] = m[b.event_date] || []).push(b); });
    return m;
  }, [items]);

  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });
  const statusColor = { pending: "bg-amber-100 text-amber-800", confirmed: "bg-blue-100 text-blue-800", completed: "bg-emerald-100 text-emerald-800", cancelled: "bg-zinc-100 text-zinc-500 line-through" };

  return (
    <div className="border border-zinc-200 rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
        <div className="font-display text-lg">{monthLabel}</div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" onClick={()=>setCursor(new Date(cursor.getFullYear(), cursor.getMonth()-1, 1))} data-testid="cal-prev"><ChevronLeft className="w-4 h-4" /></Button>
          <Button size="sm" variant="outline" onClick={()=>setCursor(new Date())} data-testid="cal-today">Today</Button>
          <Button size="sm" variant="outline" onClick={()=>setCursor(new Date(cursor.getFullYear(), cursor.getMonth()+1, 1))} data-testid="cal-next"><ChevronRight className="w-4 h-4" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200">
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => <div key={d} className="px-2 py-2 text-center font-medium">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 bg-zinc-100 gap-px">
        {cells.map((d, i) => {
          const key = d ? d.toISOString().slice(0,10) : `e-${i}`;
          const events = d ? (byDate[key] || []) : [];
          const isToday = d && d.getTime() === today.getTime();
          return (
            <div key={key} className={`bg-white min-h-[110px] p-2 ${isToday?"ring-1 ring-zinc-950":""}`}>
              {d && <div className={`text-xs font-mono mb-1 ${isToday?"font-bold":""}`}>{d.getDate()}</div>}
              <div className="space-y-1">
                {events.slice(0,3).map(e => (
                  <Link key={e.id} to={`/app/bookings/${e.id}`} className={`block text-[10px] px-1.5 py-0.5 rounded truncate ${statusColor[e.status] || "bg-zinc-100"}`} data-testid={`cal-event-${e.id}`}>
                    {e.start_time} • {e.client?.name || e.event_type?.name}
                  </Link>
                ))}
                {events.length > 3 && <div className="text-[10px] text-zinc-500">+{events.length-3} more</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Bookings() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [view, setView] = useState("list");
  const [page, setPage] = useState(1);
  useEffect(() => { api.get("/bookings").then(r => setItems(r.data)); }, []);
  const filtered = items.filter(b => !q || (b.client?.name || "").toLowerCase().includes(q.toLowerCase()) || (b.event_type?.name || "").toLowerCase().includes(q.toLowerCase()));
  const { slice, pages, total } = usePaged(filtered, page);

  return (
    <div>
      <PageHeader title="Bookings" description="All events scheduled across your team."
        actions={<>
          <div className="flex border border-zinc-200 rounded-md p-0.5 mr-2">
            <button onClick={()=>setView("list")} className={`px-3 py-1.5 text-xs rounded ${view==="list"?"bg-zinc-950 text-white":"text-zinc-600"}`} data-testid="view-list"><LayoutList className="w-3 h-3 inline mr-1" />List</button>
            <button onClick={()=>setView("calendar")} className={`px-3 py-1.5 text-xs rounded ${view==="calendar"?"bg-zinc-950 text-white":"text-zinc-600"}`} data-testid="view-calendar"><CalendarDays className="w-3 h-3 inline mr-1" />Calendar</button>
          </div>
          <Link to="/app/bookings/new"><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="new-booking-btn"><Plus className="w-4 h-4 mr-1" />New booking</Button></Link>
        </>} />
      <div className="p-8 space-y-4">
        {view === "list" && (
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400" />
            <Input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by client or event…" className="pl-9" data-testid="booking-search" />
          </div>
        )}
        {view === "calendar" ? <CalendarView items={filtered} /> :
          filtered.length === 0 ? (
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
                  {slice.map(b => (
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
              <div className="px-4 pb-4"><Pagination page={page} pages={pages} total={total} onChange={setPage} /></div>
            </div>
          )}
      </div>
    </div>
  );
}
