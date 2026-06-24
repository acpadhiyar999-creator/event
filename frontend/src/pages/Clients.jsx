import { useEffect, useState } from "react";
import { api, fmtDate, formatErr } from "@/lib/auth";
import { PageHeader, EmptyState } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";

export default function Clients() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", notes: "" });

  const load = () => api.get("/clients").then(r => setItems(r.data));
  useEffect(() => { load(); }, []);

  async function save() {
    try { await api.post("/clients", form); toast.success("Client added"); setOpen(false); setForm({ name: "", phone: "", email: "", address: "", notes: "" }); load(); }
    catch (e) { toast.error(formatErr(e)); }
  }

  return (
    <div>
      <PageHeader title="Clients" description="Your customer database with booking history."
        actions={<Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="new-client-btn"><Plus className="w-4 h-4 mr-1"/>New client</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New client</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name *</Label><Input value={form.name} onChange={e=>setForm({...form, name:e.target.value})} data-testid="cf-name" /></div>
              <div><Label>Phone *</Label><Input value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} data-testid="cf-phone" /></div>
              <div><Label>Email</Label><Input type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} /></div>
              <div><Label>Address</Label><Textarea value={form.address} onChange={e=>setForm({...form, address:e.target.value})} rows={2} /></div>
              <div><Label>Notes</Label><Textarea value={form.notes} onChange={e=>setForm({...form, notes:e.target.value})} rows={2} /></div>
              <Button onClick={save} className="bg-zinc-950 hover:bg-zinc-800 w-full" data-testid="cf-save">Save client</Button>
            </div>
          </DialogContent>
        </Dialog>} />
      <div className="p-8">
        {items.length === 0 ? <EmptyState title="No clients yet" description="Add your first client to begin." />
          : <div className="border border-zinc-200 rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b bg-zinc-50">
                <th className="text-left px-4 py-3 font-medium">Name</th><th className="text-left px-4 py-3 font-medium">Phone</th><th className="text-left px-4 py-3 font-medium">Email</th>
                <th className="text-left px-4 py-3 font-medium">Bookings</th><th className="text-left px-4 py-3 font-medium">Last</th>
              </tr></thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.id} className="border-b border-zinc-100 hover:bg-zinc-50" data-testid={`client-row-${c.id}`}>
                    <td className="px-4 py-4 font-medium">{c.name}</td>
                    <td className="px-4 py-4 font-mono text-xs text-zinc-600">{c.phone}</td>
                    <td className="px-4 py-4 text-zinc-600">{c.email || "—"}</td>
                    <td className="px-4 py-4 font-mono">{c.total_bookings || 0}</td>
                    <td className="px-4 py-4 text-zinc-500">{fmtDate(c.last_booking_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}
      </div>
    </div>
  );
}
