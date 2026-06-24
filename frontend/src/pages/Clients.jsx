import { useEffect, useState } from "react";
import { api, fmtDate, formatErr } from "@/lib/auth";
import { PageHeader, EmptyState } from "@/components/Common";
import Pagination, { usePaged } from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

const EMPTY = { name: "", phone: "", email: "", address: "", city: "", state: "", pincode: "", client_type: "individual", notes: "", tags: [] };

export default function Clients() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const { slice, pages, total } = usePaged(items, page);

  const load = () => api.get("/clients").then(r => setItems(r.data));
  useEffect(() => { load(); }, []);

  function openNew() { setEditing(null); setForm(EMPTY); setOpen(true); }
  function openEdit(c) { setEditing(c); setForm({ ...EMPTY, ...c }); setOpen(true); }

  async function save() {
    try {
      if (editing) await api.put(`/clients/${editing.id}`, form);
      else await api.post("/clients", form);
      toast.success(editing ? "Updated" : "Added"); setOpen(false); load();
    } catch (e) { toast.error(formatErr(e)); }
  }
  async function del(id) {
    if (!confirm("Delete this client?")) return;
    try { await api.delete(`/clients/${id}`); toast.success("Deleted"); load(); }
    catch (e) { toast.error(formatErr(e)); }
  }

  return (
    <div>
      <PageHeader title="Clients" description="Your customer database with booking history."
        actions={<Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="new-client-btn" onClick={openNew}><Plus className="w-4 h-4 mr-1"/>New client</Button>} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit client" : "New client"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Name *</Label><Input value={form.name} onChange={e=>setForm({...form, name:e.target.value})} data-testid="cf-name" /></div>
            <div><Label>Phone *</Label><Input value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} data-testid="cf-phone" /></div>
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} /></div>
            <div><Label>Address</Label><Textarea value={form.address} onChange={e=>setForm({...form, address:e.target.value})} rows={2} /></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={e=>setForm({...form, notes:e.target.value})} rows={2} /></div>
            <Button onClick={save} className="bg-zinc-950 hover:bg-zinc-800 w-full" data-testid="cf-save">{editing ? "Save changes" : "Add client"}</Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="p-8">
        {items.length === 0 ? <EmptyState title="No clients yet" description="Add your first client to begin." />
          : <div className="border border-zinc-200 rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b bg-zinc-50">
                <th className="text-left px-4 py-3 font-medium">Name</th><th className="text-left px-4 py-3 font-medium">Phone</th><th className="text-left px-4 py-3 font-medium">Email</th>
                <th className="text-left px-4 py-3 font-medium">Bookings</th><th className="text-left px-4 py-3 font-medium">Last</th><th></th>
              </tr></thead>
              <tbody>
                {slice.map(c => (
                  <tr key={c.id} className="border-b border-zinc-100 hover:bg-zinc-50" data-testid={`client-row-${c.id}`}>
                    <td className="px-4 py-4 font-medium">{c.name}</td>
                    <td className="px-4 py-4 font-mono text-xs text-zinc-600">{c.phone}</td>
                    <td className="px-4 py-4 text-zinc-600">{c.email || "—"}</td>
                    <td className="px-4 py-4 font-mono">{c.total_bookings || 0}</td>
                    <td className="px-4 py-4 text-zinc-500">{fmtDate(c.last_booking_date)}</td>
                    <td className="px-4 py-4 flex gap-2">
                      <button onClick={()=>openEdit(c)} data-testid={`client-edit-${c.id}`}><Pencil className="w-4 h-4 text-zinc-500 hover:text-zinc-950" /></button>
                      <button onClick={()=>del(c.id)} data-testid={`client-del-${c.id}`}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4"><Pagination page={page} pages={pages} total={total} onChange={setPage} /></div>
          </div>}
      </div>
    </div>
  );
}
