import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate, fmtMoney } from "@/lib/auth";
import { PageHeader, StatusBadge, EmptyState } from "@/components/Common";
import Pagination, { usePaged } from "@/components/Pagination";

export default function Invoices() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  useEffect(() => { api.get("/invoices").then(r => setItems(r.data)); }, []);
  const { slice, pages, total } = usePaged(items, page);
  const outstanding = items.reduce((s, i) => s + (Number(i.amount_outstanding) || 0), 0);
  const paid = items.reduce((s, i) => s + (Number(i.amount_paid) || 0), 0);

  return (
    <div>
      <PageHeader title="Invoices" description="Draft, approve, send, get paid." />
      <div className="p-8 space-y-6">
        <div className="grid grid-cols-3 gap-px bg-zinc-200 border border-zinc-200">
          <div className="bg-white p-5"><p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">Outstanding</p><p className="font-display text-2xl">{fmtMoney(outstanding)}</p></div>
          <div className="bg-white p-5"><p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">Received</p><p className="font-display text-2xl">{fmtMoney(paid)}</p></div>
          <div className="bg-white p-5"><p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">Total invoices</p><p className="font-display text-2xl font-mono">{items.length}</p></div>
        </div>
        {items.length === 0 ? <EmptyState title="No invoices" description="Create one from a booking." />
          : <div className="border border-zinc-200 rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="text-xs uppercase tracking-wider text-zinc-500 border-b bg-zinc-50">
                <th className="text-left px-4 py-3 font-medium">Invoice</th><th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Date</th><th className="text-left px-4 py-3 font-medium">Amount</th>
                <th className="text-left px-4 py-3 font-medium">Status</th><th className="text-left px-4 py-3 font-medium">Payment</th>
              </tr></thead>
              <tbody>
                {slice.map(i => (
                  <tr key={i.id} className="border-b border-zinc-100 hover:bg-zinc-50" data-testid={`invoice-row-${i.id}`}>
                    <td className="px-4 py-4"><Link to={`/app/invoices/${i.id}`} className="font-mono font-medium hover:underline">{i.invoice_number}</Link></td>
                    <td className="px-4 py-4">{i.client?.name}</td>
                    <td className="px-4 py-4 font-mono text-xs">{fmtDate(i.invoice_date)}</td>
                    <td className="px-4 py-4 font-mono">{fmtMoney(i.total_amount)}</td>
                    <td className="px-4 py-4"><StatusBadge status={i.status} /></td>
                    <td className="px-4 py-4"><StatusBadge status={i.payment_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4"><Pagination page={page} pages={pages} total={total} onChange={setPage} /></div>
          </div>}
      </div>
    </div>
  );
}
