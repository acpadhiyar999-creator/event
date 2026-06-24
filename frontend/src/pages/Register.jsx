import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth, api, formatErr } from "@/lib/auth";
import { toast } from "sonner";

export default function Register() {
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyType, setCompanyType] = useState("");
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { api.get("/company-types").then(r => setTypes(r.data)).catch(() => {}); }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await register({ company_name: companyName, email, password, company_type_id: companyType });
      toast.success("Account created");
      navigate("/onboarding");
    } catch (e) { toast.error(formatErr(e)); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-zinc-950 text-white p-12 grid-bg">
        <Link to="/" className="font-display text-lg">eventOS</Link>
        <div>
          <p className="font-display text-4xl tracking-tight leading-tight max-w-md">Start your studio's command center in 60 seconds.</p>
          <ul className="mt-8 space-y-2 text-sm text-zinc-400">
            <li>— Unlimited bookings & invoices</li>
            <li>— Custom event types & fields</li>
            <li>— Multi-role team workflows</li>
          </ul>
        </div>
        <p className="text-xs text-zinc-500">© 2026 eventOS</p>
      </div>
      <div className="flex items-center justify-center p-8">
        <form onSubmit={onSubmit} className="w-full max-w-sm" data-testid="register-form">
          <h1 className="font-display text-3xl tracking-tight mb-2">Create account</h1>
          <p className="text-sm text-zinc-500 mb-8">Start with a free workspace for your team.</p>
          <div className="space-y-4">
            <div><Label>Company name</Label><Input value={companyName} onChange={e=>setCompanyName(e.target.value)} required data-testid="reg-company" /></div>
            <div><Label>Business type</Label>
              <Select value={companyType} onValueChange={setCompanyType}>
                <SelectTrigger data-testid="reg-type"><SelectValue placeholder="Select your business type" /></SelectTrigger>
                <SelectContent>
                  {types.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Email</Label><Input type="email" value={email} onChange={e=>setEmail(e.target.value)} required data-testid="reg-email" /></div>
            <div><Label>Password</Label><Input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} data-testid="reg-password" /></div>
            <Button type="submit" disabled={loading} className="w-full bg-zinc-950 hover:bg-zinc-800 h-11" data-testid="reg-submit">{loading?"Creating…":"Create workspace"}</Button>
          </div>
          <p className="text-sm text-zinc-500 mt-6">Already have an account? <Link to="/login" className="text-zinc-950 font-medium">Sign in</Link></p>
        </form>
      </div>
    </div>
  );
}
