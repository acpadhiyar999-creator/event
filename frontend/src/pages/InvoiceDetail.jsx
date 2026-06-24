import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, fmtDate, fmtMoney, formatErr, useAuth, API } from "@/lib/auth";
import { PageHeader, StatusBadge } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Check, X, Send, Download, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export default function InvoiceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [inv, setInv] = useState(null);
  const [comments, setComments] = useState("");
  const [sendOpen, setSendOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [send, setSend] = useState({ type: "whatsapp", message: "" });
  const [pay, setPay] = useState({ amount: 0, payment_method: "bank_transfer", payment_date: new Date().toISOString().slice(0, 10), payment_reference: "" });

  const load = () => api.get(`/invoices/${id}`).then(r => setInv(r.data));
  useEffect(() => { load(); }, [id]);

  if (!inv) return <div className="p-8 text-zinc-500">Loading…</div>;

  async function approval(action) {
    try { await api.post(`/invoices/${id}/approval`, { action, comments }); toast.success(`Invoice ${action}d`); load(); setComments(""); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function sendInv() {
    try { await api.post(`/invoices/${id}/send`, { ...send, client_id: inv.client_id, invoice_id: id }); toast.success("Sent"); setSendOpen(false); load(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function recordPay() {
    try { await api.post("/payments", { ...pay, amount: Number(pay.amount), invoice_id: id }); toast.success("Payment recorded"); setPayOpen(false); load(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  const downloadPDF = () => window.open(`${API}/invoices/${id}/pdf?t=${localStorage.getItem("esm_token")}`, "_blank");

  const canApprove = user?.role === "admin" && inv.status === "pending_approval";

  return (
    <div>
      <PageHeader title={`Invoice ${inv.invoice_number}`} description={`${inv.client?.name} • ${fmtDate(inv.invoice_date)}`}
        actions={<>
          <StatusBadge status={inv.status} />
          <Button variant="outline" onClick={downloadPDF} data-testid="inv-pdf"><Download className="w-4 h-4 mr-1" />PDF</Button>
          {["draft", "rejected", "changes_requested"].includes(inv.status) && (
            <Button variant="outline" onClick={()=>window.location.href=`/app/invoices/${id}/edit`} data-testid="inv-edit">Edit</Button>
          )}
          {["approved", "sent", "partial"].includes(inv.status) && (
            <Dialog open={sendOpen} onOpenChange={setSendOpen}>
              <DialogTrigger asChild><Button variant="outline" data-testid="inv-send"><Send className="w-4 h-4 mr-1" />Send</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Send invoice</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Channel</Label>
                    <select className="w-full border border-zinc-300 rounded-md h-9 px-2 text-sm" value={send.type} onChange={e=>setSend({...send, type:e.target.value})}>
                      <option value="whatsapp">WhatsApp</option><option value="email">Email</option>
                    </select>
                  </div>
                  <div><Label>Message</Label><Textarea rows={4} value={send.message} onChange={e=>setSend({...send, message:e.target.value})} placeholder={`Hi ${inv.client?.name}, your invoice ${inv.invoice_number} for ${fmtMoney(inv.total_amount)} is ready.`} /></div>
                  <Button onClick={sendInv} className="bg-zinc-950 hover:bg-zinc-800 w-full" data-testid="inv-send-confirm">Send now</Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
          {inv.amount_outstanding > 0 && inv.status !== "draft" && (
            <Dialog open={payOpen} onOpenChange={setPayOpen}>
              <DialogTrigger asChild><Button className="bg-zinc-950 hover:bg-zinc-800" data-testid="inv-record-pay">Record payment</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Record payment</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Amount</Label><Input type="number" value={pay.amount} onChange={e=>setPay({...pay, amount:e.target.value})} data-testid="pay-amount" /></div>
                  <div><Label>Method</Label>
                    <select className="w-full border border-zinc-300 rounded-md h-9 px-2 text-sm" value={pay.payment_method} onChange={e=>setPay({...pay, payment_method:e.target.value})}>
                      <option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option><option value="digital">UPI/Digital</option><option value="check">Cheque</option>
                    </select>
                  </div>
                  <div><Label>Date</Label><Input type="date" value={pay.payment_date} onChange={e=>setPay({...pay, payment_date:e.target.value})} /></div>
                  <div><Label>Reference</Label><Input value={pay.payment_reference} onChange={e=>setPay({...pay, payment_reference:e.target.value})} /></div>
                  <Button onClick={recordPay} className="bg-zinc-950 hover:bg-zinc-800 w-full" data-testid="pay-save">Record</Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </>}
      />
      <div className="p-8 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-zinc-200 rounded-md p-6">
            <table className="w-full text-sm">
              <thead><tr className="text-xs uppercase text-zinc-500 border-b">
                <th className="text-left py-2 font-medium">Description</th><th className="text-right py-2 font-medium w-16">Qty</th>
                <th className="text-right py-2 font-medium w-24">Rate</th><th className="text-right py-2 font-medium w-28">Amount</th>
              </tr></thead>
              <tbody>
                {inv.line_items?.map((li, i) => (
                  <tr key={i} className="border-b border-zinc-100">
                    <td className="py-3">{li.description}</td>
                    <td className="py-3 text-right font-mono">{li.quantity}</td>
                    <td className="py-3 text-right font-mono">{fmtMoney(li.rate)}</td>
                    <td className="py-3 text-right font-mono">{fmtMoney(li.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-6 ml-auto max-w-xs space-y-1 font-mono text-sm">
              <div className="flex justify-between"><span className="text-zinc-500">Subtotal</span><span>{fmtMoney(inv.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Discount</span><span>-{fmtMoney(inv.discount_amount)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Tax ({inv.tax_rate}%)</span><span>{fmtMoney(inv.tax_amount)}</span></div>
              <div className="flex justify-between border-t border-zinc-950 pt-2 font-bold"><span>Total</span><span data-testid="inv-total">{fmtMoney(inv.total_amount)}</span></div>
            </div>
          </div>

          {canApprove && (
            <div className="border border-amber-200 bg-amber-50 rounded-md p-6">
              <h3 className="font-display text-lg mb-2">Pending your approval</h3>
              <Textarea placeholder="Optional comments…" value={comments} onChange={e=>setComments(e.target.value)} rows={2} className="mb-3" />
              <div className="flex gap-2">
                <Button onClick={()=>approval("approve")} className="bg-emerald-600 hover:bg-emerald-700" data-testid="inv-approve"><Check className="w-4 h-4 mr-1" />Approve</Button>
                <Button onClick={()=>approval("request_changes")} variant="outline" data-testid="inv-request-changes">Request changes</Button>
                <Button onClick={()=>approval("reject")} variant="outline" className="text-red-600" data-testid="inv-reject"><X className="w-4 h-4 mr-1" />Reject</Button>
              </div>
            </div>
          )}

          {inv.payments?.length > 0 && (
            <div className="border border-zinc-200 rounded-md p-6">
              <h3 className="font-display text-lg mb-4">Payment history</h3>
              <table className="w-full text-sm">
                <thead><tr className="text-xs uppercase text-zinc-500 border-b"><th className="text-left py-2">Date</th><th className="text-left py-2">Method</th><th className="text-right py-2">Amount</th></tr></thead>
                <tbody>{inv.payments.map(p => <tr key={p.id} className="border-b border-zinc-100"><td className="py-2">{fmtDate(p.payment_date)}</td><td className="py-2">{p.payment_method}</td><td className="py-2 text-right font-mono">{fmtMoney(p.amount)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <div className="border border-zinc-200 rounded-md p-6">
            <h4 className="text-xs uppercase tracking-wider text-zinc-500 mb-3">Bill to</h4>
            <p className="font-medium">{inv.client?.name}</p>
            <p className="text-sm text-zinc-600">{inv.client?.phone}</p>
            <p className="text-sm text-zinc-600">{inv.client?.email}</p>
            <p className="text-sm text-zinc-500 mt-2">{inv.client?.address}</p>
          </div>
          <div className="border border-zinc-200 rounded-md p-6 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-zinc-500">Paid</span><span className="font-mono">{fmtMoney(inv.amount_paid)}</span></div>
            <div className="flex justify-between"><span className="text-zinc-500">Outstanding</span><span className="font-mono font-bold">{fmtMoney(inv.amount_outstanding)}</span></div>
            <div className="flex justify-between"><span className="text-zinc-500">Payment status</span><StatusBadge status={inv.payment_status} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
