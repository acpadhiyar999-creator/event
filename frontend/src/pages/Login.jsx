import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, formatErr } from "@/lib/auth";
import { toast } from "sonner";

export default function Login() {
  const [email, setEmail] = useState("demo@bloomdecor.com");
  const [password, setPassword] = useState("Demo@123");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login(email, password);
      toast.success("Welcome back");
      if (res.user?.role === "super_admin") navigate("/admin/super");
      else if (res.company && !res.company.onboarding_complete) navigate("/onboarding");
      else navigate("/app");
    } catch (e) { toast.error(formatErr(e)); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-zinc-950 text-white p-12 grid-bg">
        <Link to="/" className="font-display text-lg" data-testid="login-brand">eventOS</Link>
        <div>
          <p className="font-display text-4xl tracking-tight leading-tight max-w-md">"From quote to PDF in under a minute. Our team finally has one source of truth."</p>
          <p className="mt-6 text-sm text-zinc-400">— Studio owner, Delhi</p>
        </div>
        <p className="text-xs text-zinc-500">© 2026 eventOS</p>
      </div>
      <div className="flex items-center justify-center p-8">
        <form onSubmit={onSubmit} className="w-full max-w-sm" data-testid="login-form">
          <h1 className="font-display text-3xl tracking-tight mb-2">Sign in</h1>
          <p className="text-sm text-zinc-500 mb-8">Welcome back. Continue managing bookings.</p>
          <div className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="login-email" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required data-testid="login-password" />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-zinc-950 hover:bg-zinc-800 h-11" data-testid="login-submit">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </div>
          <p className="text-sm text-zinc-500 mt-6">New to eventOS? <Link to="/register" className="text-zinc-950 font-medium" data-testid="link-register">Create an account</Link></p>
          <div className="mt-8 p-4 border border-zinc-200 rounded-md bg-zinc-50 text-xs space-y-1">
            <p className="font-mono text-zinc-500 uppercase tracking-wider mb-2">Demo Logins</p>
            <p><b>Admin:</b> demo@bloomdecor.com / Demo@123</p>
            <p><b>Manager:</b> manager@bloomdecor.com / Demo@123</p>
            <p><b>Super Admin:</b> superadmin@platform.com / Admin@123</p>
          </div>
        </form>
      </div>
    </div>
  );
}
