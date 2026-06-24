import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { api, formatErr, fmtMoney } from "@/lib/auth";
import { PageHeader } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

export default function InvoiceForm() {
  const [params] = useSearchParams();
  const { id } = useParams();
  const nav = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState({
    booking_id: params.get("booking_id") || "",
    invoice_date: new Date().toISOString().slice(0, 10),
    due_date: "",
    line_items: [{ description: "", quantity: 1, rate: 0, amount: 0 }],
    discount_amount: 0, discount_percentage: 0, tax_rate: 18,
    payment_terms: "", terms_conditions: "", notes: "",
  });

  useEffect(() => { api.get("/bookings").then(r => setBookings(r.data)); }, []);
  useEffect(() => {
    if (id) {
      api.get(`/invoices/${id}`).then(r => {
        const i = r.data;
        setForm({
          booking_id: i.booking_id, invoice_date: i.invoice_date, due_date: i.due_date || "",
          line_items: i.line_items || [], discount_amount: i.discount_amount || 0,
          discount_percentage: i.discount_percentage || 0, tax_rate: i.tax_rate || 0,
          payment_terms: i.payment_terms || "", terms_conditions: i.terms_conditions || "", notes: i.notes || "",
        });
      });
    }
  }, [id]);
  useEffect(() => {
    if (form.booking_id && !id) {
      const b = bookings.find(x => x.id === form.booking_id);
      if (b && form.line_items.length === 1 && !form.line_items[0].description) {
        setForm(f => ({ ...f, line_items: [{ description: `${b.event_type?.name} — ${b.client?.name}`, quantity: 1, rate: 0, amount: 0 }] }));
      }
    }
  }, [form.booking_id, bookings, id]);

  const updItem = (idx, k, v) => {
    const items = [...form.line_items];
    items[idx][k] = k === "description" ? v : Number(v);
    items[idx].amount = items[idx].quantity * items[idx].rate;
    setForm({ ...form, line_items: items });
  };
  const subtotal = form.line_items.reduce((s, i) => s + (Number(i.quantity) * Number(i.rate)), 0);
  const discount = form.discount_percentage ? subtotal * form.discount_percentage / 100 : Number(form.discount_amount || 0);
  const taxable = Math.max(subtotal - discount, 0);
  const tax = taxable * Number(form.tax_rate || 0) / 100;
  const total = taxable + tax;

  async function save(submit = false) {
    try {
      let data;
      if (id) {
        const res = await api.put(`/invoices/${id}`, form);
        data = res.data;
      } else {
        const res = await api.post("/invoices", form);
        data = res.data;
      }
      if (submit) await api.post(`/invoices/${data.id}/submit`);
      toast.success(submit ? "Submitted for approval" : id ? "Updated" : "Saved as draft");
      nav(`/app/invoices/${data.id}`);
    } catch (e) { toast.error(formatErr(e)); }
  }

  return (
    <div>
      <PageHeader title={id ? "Edit invoice" : "New invoice"} />
      <div className="p-8 max-w-4xl space-y-6">
        <div className="border border-zinc-200 rounded-md p-6 space-y-4">
          <div><Label>Booking *</Label>
            <Select value={form.booking_id} onValueChange={v=>setForm({...form, booking_id: v})}>
              <SelectTrigger data-testid="if-booking"><SelectValue placeholder="Select booking" /></SelectTrigger>
              <SelectContent>{bookings.map(b => <SelectItem key={b.id} value={b.id}>{b.event_type?.name} — {b.client?.name} • {b.event_date}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Invoice date</Label><Input type="date" value={form.invoice_date} onChange={e=>setForm({...form, invoice_date:e.target.value})} /></div>
            <div><Label>Due date</Label><Input type="date" value={form.due_date} onChange={e=>setForm({...form, due_date:e.target.value})} /></div>
          </div>
        </div>

        <div className="border border-zinc-200 rounded-md p-6">
          <div className="flex justify-between items-center mb-4"><h3 className="font-display text-lg">Line items</h3>
            <Button size="sm" variant="outline" onClick={()=>setForm({...form, line_items: [...form.line_items, { description: "", quantity: 1, rate: 0, amount: 0 }]})}><Plus className="w-3 h-3 mr-1" />Add</Button>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b">
              <th className="text-left py-2 font-medium">Description</th><th className="text-left py-2 font-medium w-20">Qty</th>
              <th className="text-left py-2 font-medium w-32">Rate</th><th className="text-right py-2 font-medium w-32">Amount</th><th className="w-10"></th>
            </tr></thead>
            <tbody>
              {form.line_items.map((it, i) => (
                <tr key={i} className="border-b border-zinc-100">
                  <td className="py-2 pr-2"><Input value={it.description} onChange={e=>updItem(i, "description", e.target.value)} data-testid={`if-desc-${i}`} /></td>
                  <td className="py-2 pr-2"><Input type="number" value={it.quantity} onChange={e=>updItem(i, "quantity", e.target.value)} /></td>
                  <td className="py-2 pr-2"><Input type="number" value={it.rate} onChange={e=>updItem(i, "rate", e.target.value)} data-testid={`if-rate-${i}`} /></td>
                  <td className="py-2 text-right font-mono">{fmtMoney(it.quantity * it.rate)}</td>
                  <td><button onClick={()=>setForm({...form, line_items: form.line_items.filter((_,x)=>x!==i)})}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-6 ml-auto max-w-xs space-y-2 font-mono text-sm">
            <div className="flex justify-between"><span className="text-zinc-500">Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
            <div className="flex justify-between items-center gap-2"><span className="text-zinc-500">Discount %</span>
              <Input type="number" value={form.discount_percentage} onChange={e=>setForm({...form, discount_percentage: Number(e.target.value)})} className="w-20 h-7" />
            </div>
            <div className="flex justify-between items-center gap-2"><span className="text-zinc-500">Tax %</span>
              <Input type="number" value={form.tax_rate} onChange={e=>setForm({...form, tax_rate: Number(e.target.value)})} className="w-20 h-7" />
            </div>
            <div className="flex justify-between border-t border-zinc-950 pt-2 font-bold"><span>Total</span><span>{fmtMoney(total)}</span></div>
          </div>
        </div>

        <div className="border border-zinc-200 rounded-md p-6 space-y-4">
          <div><Label>Payment terms</Label><Textarea value={form.payment_terms} onChange={e=>setForm({...form, payment_terms:e.target.value})} rows={2} /></div>
          <div><Label>Terms & conditions</Label><Textarea value={form.terms_conditions} onChange={e=>setForm({...form, terms_conditions:e.target.value})} rows={3} /></div>
          <div><Label>Notes</Label><Textarea value={form.notes} onChange={e=>setForm({...form, notes:e.target.value})} rows={2} /></div>
        </div>

        <div className="flex gap-3">
          <Button onClick={()=>save(false)} variant="outline" data-testid="if-draft">Save as draft</Button>
          <Button onClick={()=>save(true)} className="bg-zinc-950 hover:bg-zinc-800" data-testid="if-submit">Submit for approval</Button>
        </div>
      </div>
    </div>
  );
}
