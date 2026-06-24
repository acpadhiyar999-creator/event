import { useState } from "react";
import { useAuth, api, formatErr } from "@/lib/auth";
import { PageHeader } from "@/components/Common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    first_name: user?.first_name || "", last_name: user?.last_name || "",
    phone: user?.phone || "", password: "",
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    if (form.password && form.password.length < 8) { toast.error("Password must be ≥ 8 characters"); return; }
    setSaving(true);
    try {
      const body = { first_name: form.first_name, last_name: form.last_name, phone: form.phone };
      if (form.password) body.password = form.password;
      await api.put("/auth/profile", body);
      toast.success("Profile updated"); setForm({ ...form, password: "" });
    } catch (e) { toast.error(formatErr(e)); }
    finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title="Profile" description="Manage your personal details and password." />
      <div className="p-8 max-w-xl">
        <div className="border border-zinc-200 rounded-md p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>First name</Label><Input value={form.first_name} onChange={e=>setForm({...form, first_name:e.target.value})} data-testid="profile-first" /></div>
            <div><Label>Last name</Label><Input value={form.last_name} onChange={e=>setForm({...form, last_name:e.target.value})} data-testid="profile-last" /></div>
          </div>
          <div><Label>Email</Label><Input value={user?.email || ""} disabled className="bg-zinc-50" /></div>
          <div><Label>Phone</Label><Input value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} data-testid="profile-phone" /></div>
          <div><Label>New password (optional)</Label><Input type="password" value={form.password} onChange={e=>setForm({...form, password:e.target.value})} placeholder="Leave blank to keep current" data-testid="profile-pwd" /></div>
          <Button onClick={save} disabled={saving} className="bg-zinc-950 hover:bg-zinc-800" data-testid="profile-save">{saving?"Saving…":"Save changes"}</Button>
        </div>
      </div>
    </div>
  );
}
