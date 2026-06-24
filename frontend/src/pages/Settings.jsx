import { useEffect, useState } from "react";
import { api, formatErr, useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

export default function Settings() {
  const { company, refreshCompany } = useAuth();
  const [c, setC] = useState(company || {});
  const [eventTypes, setEventTypes] = useState([]);
  const [newET, setNewET] = useState("");
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ email: "", first_name: "", last_name: "", role: "employee", password: "Welcome@123" });
  const [fields, setFields] = useState([]);
  const [newField, setNewField] = useState({ field_name: "", field_type: "text", field_category: "event", event_type_id: "", required: false, options: [] });
  const [payOpts, setPayOpts] = useState([]);
  const [newPayOpt, setNewPayOpt] = useState({ payment_method: "bank_transfer", display_name: "", account_details: "", instructions: "", show_on_invoice: true, is_enabled: true });
  const [terms, setTerms] = useState({ content: "", show_on_invoice: true });

  useEffect(() => { setC(company || {}); }, [company]);
  const loadAll = () => Promise.all([
    api.get("/event-types").then(r => setEventTypes(r.data)),
    api.get("/users").then(r => setUsers(r.data)),
    api.get("/custom-fields").then(r => setFields(r.data)),
    api.get("/payment-options").then(r => setPayOpts(r.data)),
    api.get("/terms").then(r => setTerms(r.data || { content: "", show_on_invoice: true })),
  ]);
  useEffect(() => { loadAll(); }, []);

  async function saveCompany() {
    try { await api.put("/company", c); toast.success("Saved"); refreshCompany(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function addET() {
    try { await api.post("/event-types", { name: newET, status: "active", display_order: eventTypes.length }); setNewET(""); loadAll(); toast.success("Added"); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function addUser() {
    try { await api.post("/users", newUser); toast.success("User added"); setNewUser({ email: "", first_name: "", last_name: "", role: "employee", password: "Welcome@123" }); loadAll(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function addField() {
    try { await api.post("/custom-fields", { ...newField, options: newField.field_type === "dropdown" ? (newField.options || []) : [] }); toast.success("Added"); setNewField({ field_name: "", field_type: "text", field_category: "event", event_type_id: "", required: false, options: [] }); loadAll(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function addPayOpt() {
    try { await api.post("/payment-options", newPayOpt); toast.success("Added"); setNewPayOpt({ payment_method: "bank_transfer", display_name: "", account_details: "", instructions: "", show_on_invoice: true, is_enabled: true }); loadAll(); }
    catch (e) { toast.error(formatErr(e)); }
  }
  async function saveTerms() {
    try { await api.put("/terms", terms); toast.success("Saved"); }
    catch (e) { toast.error(formatErr(e)); }
  }

  async function delET(id) { if(!confirm("Delete event type?"))return; try{await api.delete(`/event-types/${id}`); loadAll(); toast.success("Deleted");}catch(e){toast.error(formatErr(e));} }
  async function delField(id) { if(!confirm("Delete field?"))return; try{await api.delete(`/custom-fields/${id}`); loadAll(); toast.success("Deleted");}catch(e){toast.error(formatErr(e));} }
  async function delUser(id) { if(!confirm("Deactivate user?"))return; try{await api.delete(`/users/${id}`); loadAll(); toast.success("Done");}catch(e){toast.error(formatErr(e));} }
  async function changeRole(id, role) { try{await api.put(`/users/${id}/role`, {role}); loadAll(); toast.success("Role updated");}catch(e){toast.error(formatErr(e));} }
  async function delPayOpt(id) { if(!confirm("Delete option?"))return; try{await api.delete(`/payment-options/${id}`); loadAll(); toast.success("Deleted");}catch(e){toast.error(formatErr(e));} }

  return (
    <div>
      <PageHeader title="Settings" description="Configure your workspace." />
      <div className="p-8">
        <Tabs defaultValue="company">
          <TabsList className="mb-6">
            <TabsTrigger value="company" data-testid="tab-settings-company">Company</TabsTrigger>
            <TabsTrigger value="event-types" data-testid="tab-settings-event-types">Event types</TabsTrigger>
            <TabsTrigger value="custom-fields" data-testid="tab-settings-fields">Custom fields</TabsTrigger>
            <TabsTrigger value="team" data-testid="tab-settings-team">Team</TabsTrigger>
            <TabsTrigger value="payments" data-testid="tab-settings-payments">Payment options</TabsTrigger>
            <TabsTrigger value="terms" data-testid="tab-settings-terms">Terms</TabsTrigger>
          </TabsList>

          <TabsContent value="company">
            <div className="max-w-2xl border border-zinc-200 rounded-md p-6 space-y-4">
              <div><Label>Name</Label><Input value={c.name || ""} onChange={e=>setC({...c, name: e.target.value})} /></div>
              <div><Label>Phone</Label><Input value={c.phone || ""} onChange={e=>setC({...c, phone: e.target.value})} /></div>
              <div><Label>Address</Label><Textarea value={c.address || ""} onChange={e=>setC({...c, address: e.target.value})} rows={3} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Website</Label><Input value={c.website_url || ""} onChange={e=>setC({...c, website_url: e.target.value})} /></div>
                <div><Label>GST</Label><Input value={c.gst_number || ""} onChange={e=>setC({...c, gst_number: e.target.value})} /></div>
                <div><Label>Tax rate %</Label><Input type="number" value={c.tax_rate || 0} onChange={e=>setC({...c, tax_rate: Number(e.target.value)})} /></div>
                <div><Label>Invoice prefix</Label><Input value={c.invoice_prefix || ""} onChange={e=>setC({...c, invoice_prefix: e.target.value})} /></div>
              </div>
              <Button onClick={saveCompany} className="bg-zinc-950 hover:bg-zinc-800" data-testid="save-company">Save changes</Button>
            </div>
          </TabsContent>

          <TabsContent value="event-types">
            <div className="max-w-2xl border border-zinc-200 rounded-md p-6">
              <div className="flex gap-2 mb-4">
                <Input value={newET} onChange={e=>setNewET(e.target.value)} placeholder="e.g. Mehendi Ceremony" data-testid="new-et-input" />
                <Button onClick={addET} className="bg-zinc-950 hover:bg-zinc-800" data-testid="new-et-btn"><Plus className="w-4 h-4 mr-1" />Add</Button>
              </div>
              <div className="space-y-2">{eventTypes.map(t => <div key={t.id} className="flex items-center justify-between border border-zinc-100 rounded-md p-3 text-sm"><span>{t.icon} {t.name}</span><div className="flex items-center gap-3"><span className="text-xs text-zinc-500">{t.status}</span><button onClick={()=>delET(t.id)} data-testid={`del-et-${t.id}`}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button></div></div>)}</div>
            </div>
          </TabsContent>

          <TabsContent value="custom-fields">
            <div className="max-w-3xl border border-zinc-200 rounded-md p-6">
              <h3 className="font-display text-lg mb-4">Create field</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div><Label>Field name</Label><Input value={newField.field_name} onChange={e=>setNewField({...newField, field_name: e.target.value})} /></div>
                <div><Label>Type</Label>
                  <Select value={newField.field_type} onValueChange={v=>setNewField({...newField, field_type: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{["text","textarea","number","date","dropdown","checkbox"].map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Category</Label>
                  <Select value={newField.field_category} onValueChange={v=>setNewField({...newField, field_category: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="event">Event</SelectItem><SelectItem value="client">Client</SelectItem></SelectContent>
                  </Select>
                </div>
                {newField.field_category === "event" && <div><Label>Event type</Label>
                  <Select value={newField.event_type_id} onValueChange={v=>setNewField({...newField, event_type_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{eventTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>}
                {newField.field_type === "dropdown" && <div className="col-span-2"><Label>Options (comma-separated)</Label>
                  <Input value={(newField.options || []).join(",")} onChange={e=>setNewField({...newField, options: e.target.value.split(",").map(s=>s.trim())})} />
                </div>}
                <div className="col-span-2 flex items-center gap-2">
                  <input type="checkbox" id="show_in_invoice" checked={newField.show_in_invoice || false} onChange={e=>setNewField({...newField, show_in_invoice: e.target.checked})} data-testid="cf-show-invoice" />
                  <label htmlFor="show_in_invoice" className="text-sm">Show in invoice PDF</label>
                </div>
                <div className="col-span-2 flex items-center gap-2">
                  <input type="checkbox" id="cf_required" checked={newField.required || false} onChange={e=>setNewField({...newField, required: e.target.checked})} />
                  <label htmlFor="cf_required" className="text-sm">Required field</label>
                </div>
              </div>
              <Button onClick={addField} className="bg-zinc-950 hover:bg-zinc-800" data-testid="add-field-btn">Add field</Button>
              <div className="mt-6 space-y-2">{fields.map(f => <div key={f.id} className="flex items-center justify-between border border-zinc-100 rounded-md p-3 text-sm"><span>{f.field_name} <span className="text-xs text-zinc-500 ml-2">{f.field_type} • {f.field_category}</span></span><button onClick={()=>delField(f.id)}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button></div>)}</div>
            </div>
          </TabsContent>

          <TabsContent value="team">
            <div className="max-w-3xl border border-zinc-200 rounded-md p-6">
              <h3 className="font-display text-lg mb-4">Invite team member</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div><Label>First name</Label><Input value={newUser.first_name} onChange={e=>setNewUser({...newUser, first_name: e.target.value})} /></div>
                <div><Label>Last name</Label><Input value={newUser.last_name} onChange={e=>setNewUser({...newUser, last_name: e.target.value})} /></div>
                <div><Label>Email</Label><Input type="email" value={newUser.email} onChange={e=>setNewUser({...newUser, email: e.target.value})} /></div>
                <div><Label>Role</Label>
                  <Select value={newUser.role} onValueChange={v=>setNewUser({...newUser, role: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{["manager","employee","viewer"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="col-span-2"><Label>Temporary password</Label><Input value={newUser.password} onChange={e=>setNewUser({...newUser, password: e.target.value})} /></div>
              </div>
              <Button onClick={addUser} className="bg-zinc-950 hover:bg-zinc-800" data-testid="add-user-btn">Add user</Button>
              <div className="mt-6 space-y-2">{users.map(u => <div key={u.id} className="flex items-center justify-between border border-zinc-100 rounded-md p-3 text-sm"><div><span className="font-medium">{u.first_name} {u.last_name}</span><span className="text-zinc-500 ml-2">{u.email}</span></div><div className="flex items-center gap-3">
                <select value={u.role} onChange={e=>changeRole(u.id, e.target.value)} className="text-xs border border-zinc-200 rounded h-7 px-2" data-testid={`role-${u.id}`}>{["admin","manager","employee","viewer"].map(r=><option key={r} value={r}>{r}</option>)}</select>
                <span className="text-xs text-zinc-500">{u.status}</span>
                <button onClick={()=>delUser(u.id)}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button>
              </div></div>)}</div>
            </div>
          </TabsContent>

          <TabsContent value="payments">
            <div className="max-w-3xl border border-zinc-200 rounded-md p-6">
              <h3 className="font-display text-lg mb-4">Payment options</h3>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div><Label>Method</Label>
                  <Select value={newPayOpt.payment_method} onValueChange={v=>setNewPayOpt({...newPayOpt, payment_method: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{["bank_transfer","cash","check","digital","other"].map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Display name</Label><Input value={newPayOpt.display_name} onChange={e=>setNewPayOpt({...newPayOpt, display_name: e.target.value})} /></div>
                <div className="col-span-2"><Label>Account details</Label><Textarea value={newPayOpt.account_details} onChange={e=>setNewPayOpt({...newPayOpt, account_details: e.target.value})} rows={3} /></div>
              </div>
              <Button onClick={addPayOpt} className="bg-zinc-950 hover:bg-zinc-800">Add option</Button>
              <div className="mt-6 space-y-2">{payOpts.map(p => <div key={p.id} className="border border-zinc-100 rounded-md p-3 text-sm flex justify-between items-start"><div><div className="font-medium">{p.display_name}</div><pre className="text-xs text-zinc-500 mt-1 whitespace-pre-wrap">{p.account_details}</pre></div><button onClick={()=>delPayOpt(p.id)}><Trash2 className="w-4 h-4 text-zinc-400 hover:text-red-500" /></button></div>)}</div>
            </div>
          </TabsContent>

          <TabsContent value="terms">
            <div className="max-w-2xl border border-zinc-200 rounded-md p-6">
              <Label>Terms & conditions (shown on invoice PDF)</Label>
              <Textarea value={terms.content} onChange={e=>setTerms({...terms, content: e.target.value})} rows={10} />
              <Button onClick={saveTerms} className="bg-zinc-950 hover:bg-zinc-800 mt-4" data-testid="save-terms">Save terms</Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
