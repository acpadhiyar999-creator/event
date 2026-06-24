import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatErr } from "@/lib/auth";
import { PageHeader } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function BookingForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const [eventTypes, setEventTypes] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [customFields, setCustomFields] = useState([]);
  const [form, setForm] = useState({
    event_type_id: "", client_id: "", assigned_employee_ids: [],
    event_date: "", start_time: "10:00", end_time: "14:00",
    location: "", status: "pending", custom_field_values: {}, special_instructions: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/event-types"), api.get("/clients"), api.get("/users")]).then(([e, c, u]) => {
      setEventTypes(e.data); setClients(c.data); setEmployees(u.data.filter(x => ["employee", "manager"].includes(x.role)));
    });
    if (id) api.get(`/bookings/${id}`).then(r => setForm({ ...form, ...r.data }));
  }, [id]);

  useEffect(() => {
    if (form.event_type_id) api.get("/custom-fields", { params: { category: "event", event_type_id: form.event_type_id } }).then(r => setCustomFields(r.data));
  }, [form.event_type_id]);

  const upd = (k, v) => setForm({ ...form, [k]: v });
  const updCF = (name, v) => setForm({ ...form, custom_field_values: { ...form.custom_field_values, [name]: v } });

  async function save() {
    setSaving(true);
    try {
      if (id) await api.put(`/bookings/${id}`, form);
      else await api.post("/bookings", form);
      toast.success("Saved"); nav("/app/bookings");
    } catch (e) { toast.error(formatErr(e)); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title={id ? "Edit booking" : "New booking"} />
      <div className="p-8 max-w-3xl space-y-6">
        <div className="border border-zinc-200 rounded-md p-6 space-y-4">
          <div>
            <Label>Event type *</Label>
            <Select value={form.event_type_id} onValueChange={v=>upd("event_type_id", v)}>
              <SelectTrigger data-testid="bf-event-type"><SelectValue placeholder="Select event type" /></SelectTrigger>
              <SelectContent>{eventTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.icon} {t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Client *</Label>
            <Select value={form.client_id} onValueChange={v=>upd("client_id", v)}>
              <SelectTrigger data-testid="bf-client"><SelectValue placeholder="Select client" /></SelectTrigger>
              <SelectContent>{clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name} — {c.phone}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Date *</Label><Input type="date" value={form.event_date} onChange={e=>upd("event_date", e.target.value)} data-testid="bf-date" /></div>
            <div><Label>Start time</Label><Input type="time" value={form.start_time} onChange={e=>upd("start_time", e.target.value)} /></div>
            <div><Label>End time</Label><Input type="time" value={form.end_time} onChange={e=>upd("end_time", e.target.value)} /></div>
          </div>
          <div><Label>Location *</Label><Input value={form.location} onChange={e=>upd("location", e.target.value)} data-testid="bf-location" /></div>
          <div><Label>Assign employees</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {employees.map(e => (
                <button key={e.id} type="button" onClick={()=>{
                  const has = form.assigned_employee_ids.includes(e.id);
                  upd("assigned_employee_ids", has ? form.assigned_employee_ids.filter(x=>x!==e.id) : [...form.assigned_employee_ids, e.id]);
                }} className={`text-xs px-3 py-1.5 rounded-full border ${form.assigned_employee_ids.includes(e.id)?"bg-zinc-950 text-white border-zinc-950":"border-zinc-300 text-zinc-700"}`}>
                  {e.first_name} {e.last_name}
                </button>
              ))}
            </div>
          </div>
          <div><Label>Status</Label>
            <Select value={form.status} onValueChange={v=>upd("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["pending","confirmed","completed","cancelled"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {customFields.length > 0 && (
          <div className="border border-zinc-200 rounded-md p-6 space-y-4">
            <h3 className="font-display text-lg">Event details</h3>
            {customFields.map(f => (
              <div key={f.id}>
                <Label>{f.field_name}{f.required && " *"}</Label>
                {f.field_type === "textarea" ? <Textarea value={form.custom_field_values[f.field_name] || ""} onChange={e=>updCF(f.field_name, e.target.value)} />
                  : f.field_type === "dropdown" ? (
                    <Select value={form.custom_field_values[f.field_name] || ""} onValueChange={v=>updCF(f.field_name, v)}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>{(f.options || []).map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                    </Select>
                  ) : <Input type={f.field_type === "number" ? "number" : f.field_type === "date" ? "date" : "text"} value={form.custom_field_values[f.field_name] || ""} onChange={e=>updCF(f.field_name, f.field_type==="number"?Number(e.target.value):e.target.value)} />}
              </div>
            ))}
          </div>
        )}

        <div className="border border-zinc-200 rounded-md p-6">
          <Label>Special instructions</Label>
          <Textarea value={form.special_instructions} onChange={e=>upd("special_instructions", e.target.value)} rows={3} />
        </div>

        <div className="flex gap-3">
          <Button onClick={save} disabled={saving} className="bg-zinc-950 hover:bg-zinc-800" data-testid="bf-save">{saving?"Saving…":"Save booking"}</Button>
          <Button variant="outline" onClick={()=>nav(-1)}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}
