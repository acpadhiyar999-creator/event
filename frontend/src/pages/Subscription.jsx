import { useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/auth";
import { PageHeader, StatusBadge } from "@/components/Common";
import { Check } from "lucide-react";

export default function Subscription() {
  const [sub, setSub] = useState(null);
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    api.get("/subscription").then(r => setSub(r.data)).catch(() => {});
    api.get("/plans").then(r => setPlans(r.data)).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Subscription" description="Your current plan and available upgrades." />
      <div className="p-8 space-y-6 max-w-4xl">
        <div className="border border-zinc-200 rounded-md p-6" data-testid="sub-current">
          <p className="text-xs uppercase tracking-wider text-zinc-500 mb-2">Current</p>
          <div className="flex items-end justify-between flex-wrap gap-4">
            <div>
              <h2 className="font-display text-3xl">{sub?.plan?.name || "Trial / No plan"}</h2>
              <p className="text-sm text-zinc-500 mt-1">Status: <StatusBadge status={sub?.status || "trial"} /></p>
            </div>
            <div className="text-right">
              {sub?.expires_at && <p className="text-sm">Expires: <span className="font-mono">{fmtDate(sub.expires_at)}</span></p>}
              {sub?.days_remaining != null && <p className={`text-xs mt-1 ${sub.days_remaining < 7 ? "text-red-600" : "text-zinc-500"}`}>{sub.days_remaining} days remaining</p>}
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-display text-lg mb-4">Available plans</h3>
          <p className="text-sm text-zinc-500 mb-4">Plans are assigned manually by your platform administrator. Contact support to upgrade.</p>
          <div className="grid md:grid-cols-3 gap-px bg-zinc-200 border border-zinc-200">
            {plans.map(p => (
              <div key={p.id} className="bg-white p-6" data-testid={`plan-${p.id}`}>
                <p className="font-display text-xl">{p.name}</p>
                <p className="font-display text-3xl mt-2">₹{p.price.toLocaleString("en-IN")}</p>
                <p className="text-xs text-zinc-500 mt-1">{p.duration_days} days</p>
                <p className="text-sm text-zinc-600 mt-4">{p.description}</p>
                <ul className="mt-4 space-y-1 text-xs text-zinc-600">
                  <li className="flex items-center gap-1"><Check className="w-3 h-3" /> Unlimited bookings</li>
                  <li className="flex items-center gap-1"><Check className="w-3 h-3" /> Branded invoices</li>
                  <li className="flex items-center gap-1"><Check className="w-3 h-3" /> Multi-role team</li>
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
