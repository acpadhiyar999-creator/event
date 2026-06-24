import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { api, fmtDate, fmtMoney, formatErr } from "@/lib/auth";
import { PageHeader, StatusBadge } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Pencil, FileText, Ban } from "lucide-react";
import { toast } from "sonner";

export default function BookingDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [b, setB] = useState(null);

  useEffect(() => { api.get(`/bookings/${id}`).then(r => setB(r.data)); }, [id]);

  if (!b) return <div className="p-8 text-zinc-500">Loading…</div>;

  async function cancelBooking() {
    if (!confirm("Cancel this booking?")) return;
    try {
      await api.put(`/bookings/${id}`, { status: "cancelled", cancellation_reason: "client_request" });
      toast.success("Cancelled"); api.get(`/bookings/${id}`).then(r => setB(r.data));
    } catch (e) { toast.error(formatErr(e)); }
  }

  return (
    <div>
      <PageHeader title={`${b.event_type?.name || "Booking"} — ${b.client?.name || ""}`} description={`${fmtDate(b.event_date)} • ${b.start_time} – ${b.end_time}`}
        actions={<>
          <StatusBadge status={b.status} />
          <Link to={`/app/bookings/${id}/edit`}><Button variant="outline" data-testid="bd-edit"><Pencil className="w-4 h-4 mr-1"/>Edit</Button></Link>
          <Link to={`/app/invoices/new?booking_id=${id}`}><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="bd-create-invoice"><FileText className="w-4 h-4 mr-1"/>Invoice</Button></Link>
          {b.status !== "cancelled" && <Button variant="outline" onClick={cancelBooking} data-testid="bd-cancel"><Ban className="w-4 h-4 mr-1"/>Cancel</Button>}
        </>} />
      <div className="p-8">
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="invoices" data-testid="tab-invoices">Invoices ({b.invoices?.length || 0})</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-6">
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 border border-zinc-200 rounded-md p-6 space-y-4">
                <div><span className="text-xs uppercase tracking-wider text-zinc-500">Location</span><p className="text-sm">{b.location}</p></div>
                <div><span className="text-xs uppercase tracking-wider text-zinc-500">Assigned</span>
                  <div className="flex gap-2 flex-wrap mt-1">{b.employees?.map(e => <span key={e.id} className="text-xs px-2 py-1 bg-zinc-100 rounded">{e.first_name} {e.last_name}</span>)}</div>
                </div>
                <div><span className="text-xs uppercase tracking-wider text-zinc-500">Special instructions</span><p className="text-sm">{b.special_instructions || "—"}</p></div>
              </div>
              <div className="border border-zinc-200 rounded-md p-6 space-y-3">
                <h3 className="font-display text-lg">Client</h3>
                <p className="text-sm font-medium">{b.client?.name}</p>
                <p className="text-sm text-zinc-600">{b.client?.phone}</p>
                <p className="text-sm text-zinc-600">{b.client?.email}</p>
                <p className="text-sm text-zinc-500">{b.client?.address}</p>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="invoices" className="mt-6">
            <div className="border border-zinc-200 rounded-md">
              <table className="w-full text-sm">
                <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b border-zinc-200">
                  <th className="text-left px-4 py-3">Invoice #</th><th className="text-left px-4 py-3">Date</th><th className="text-left px-4 py-3">Amount</th><th className="text-left px-4 py-3">Status</th>
                </tr></thead>
                <tbody>
                  {b.invoices?.map(i => (
                    <tr key={i.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                      <td className="px-4 py-3"><Link to={`/app/invoices/${i.id}`} className="font-medium hover:underline">{i.invoice_number}</Link></td>
                      <td className="px-4 py-3">{fmtDate(i.invoice_date)}</td>
                      <td className="px-4 py-3 font-mono">{fmtMoney(i.total_amount)}</td>
                      <td className="px-4 py-3"><StatusBadge status={i.status} /></td>
                    </tr>
                  ))}
                  {b.invoices?.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-zinc-500">No invoices yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </TabsContent>
          <TabsContent value="details" className="mt-6">
            <div className="border border-zinc-200 rounded-md p-6">
              <h3 className="font-display text-lg mb-4">Custom fields</h3>
              <dl className="grid grid-cols-2 gap-4">
                {Object.entries(b.custom_field_values || {}).map(([k,v]) => (
                  <div key={k}><dt className="text-xs uppercase tracking-wider text-zinc-500">{k}</dt><dd className="text-sm mt-1">{String(v)}</dd></div>
                ))}
              </dl>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
