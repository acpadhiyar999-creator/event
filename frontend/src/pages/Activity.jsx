import { useEffect, useState } from "react";
import { api } from "@/lib/auth";
import { PageHeader } from "@/components/Common";

export default function Activity() {
  const [items, setItems] = useState([]);
  useEffect(() => { api.get("/activity").then(r => setItems(r.data)); }, []);
  return (
    <div>
      <PageHeader title="Activity log" description="Complete audit trail of workspace events." />
      <div className="p-8">
        <div className="border border-zinc-200 rounded-md divide-y divide-zinc-100">
          {items.map(a => (
            <div key={a.id} className="flex items-start gap-4 p-4 text-sm" data-testid={`activity-${a.id}`}>
              <span className="font-mono text-xs text-zinc-500 w-44 shrink-0">{new Date(a.timestamp).toLocaleString()}</span>
              <span className="font-medium w-32 shrink-0">{a.user_name}</span>
              <span className="px-2 py-0.5 bg-zinc-100 rounded text-xs uppercase tracking-wider shrink-0">{a.action_type}</span>
              <span className="text-zinc-600">{a.entity_type} — {a.details}</span>
            </div>
          ))}
          {items.length === 0 && <div className="p-12 text-center text-sm text-zinc-500">No activity yet.</div>}
        </div>
      </div>
    </div>
  );
}
