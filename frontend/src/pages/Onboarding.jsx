import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, api, formatErr } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function Onboarding() {
  const { company, refreshCompany } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: company?.name || "",
    phone: "", address: "", website_url: "", gst_number: "",
    timezone: "Asia/Kolkata", currency: "INR", tax_rate: 18,
    invoice_prefix: "INV",
  });
  const [eventTypeName, setEventTypeName] = useState("");
  const [loading, setLoading] = useState(false);

  const upd = (k, v) => setForm({ ...form, [k]: v });

  async function finish() {
    setLoading(true);
    try {
      await api.put("/company", { ...form, tax_rate: Number(form.tax_rate), onboarding_complete: true });
      if (eventTypeName.trim()) {
        await api.post("/event-types", { name: eventTypeName, status: "active", display_order: 0 });
      }
      await refreshCompany();
      toast.success("Workspace ready");
      navigate("/app");
    } catch (e) { toast.error(formatErr(e)); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.15em] text-zinc-500 mb-2">Step {step} of 3</p>
          <div className="flex gap-1">
            {[1,2,3].map(i => <div key={i} className={`h-1 flex-1 rounded ${i<=step?"bg-zinc-950":"bg-zinc-200"}`} />)}
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-md p-8">
          {step === 1 && (
            <>
              <h2 className="font-display text-2xl tracking-tight mb-1">Company information</h2>
              <p className="text-sm text-zinc-500 mb-6">Add basics that appear on invoices and communications.</p>
              <div className="space-y-4">
                <div><Label>Company name</Label><Input value={form.name} onChange={e=>upd("name", e.target.value)} data-testid="onb-name" /></div>
                <div><Label>Phone</Label><Input value={form.phone} onChange={e=>upd("phone", e.target.value)} data-testid="onb-phone" /></div>
                <div><Label>Address</Label><Textarea value={form.address} onChange={e=>upd("address", e.target.value)} rows={3} data-testid="onb-address" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Website</Label><Input value={form.website_url} onChange={e=>upd("website_url", e.target.value)} /></div>
                  <div><Label>GST number</Label><Input value={form.gst_number} onChange={e=>upd("gst_number", e.target.value)} /></div>
                </div>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h2 className="font-display text-2xl tracking-tight mb-1">Business configuration</h2>
              <p className="text-sm text-zinc-500 mb-6">Defaults for invoices and reporting.</p>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Timezone</Label><Input value={form.timezone} onChange={e=>upd("timezone", e.target.value)} /></div>
                <div><Label>Currency</Label><Input value={form.currency} onChange={e=>upd("currency", e.target.value)} /></div>
                <div><Label>Default tax rate (%)</Label><Input type="number" value={form.tax_rate} onChange={e=>upd("tax_rate", e.target.value)} /></div>
                <div><Label>Invoice prefix</Label><Input value={form.invoice_prefix} onChange={e=>upd("invoice_prefix", e.target.value)} /></div>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h2 className="font-display text-2xl tracking-tight mb-1">Create your first event type</h2>
              <p className="text-sm text-zinc-500 mb-6">Event types power your bookings & custom fields. You can add more later.</p>
              <Label>Event type name</Label>
              <Input value={eventTypeName} onChange={e=>setEventTypeName(e.target.value)} placeholder="e.g. Wedding Decoration" data-testid="onb-event-type" />
            </>
          )}
          <div className="flex justify-between mt-8">
            <Button variant="outline" onClick={()=>setStep(Math.max(1,step-1))} disabled={step===1}>Back</Button>
            {step<3 ? <Button onClick={()=>setStep(step+1)} className="bg-zinc-950 hover:bg-zinc-800" data-testid="onb-next">Continue</Button>
              : <Button onClick={finish} disabled={loading} className="bg-zinc-950 hover:bg-zinc-800" data-testid="onb-finish">{loading?"Saving…":"Finish setup"}</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}
