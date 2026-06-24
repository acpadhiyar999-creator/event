import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE = 20;

export function usePaged(items, page) {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), pages);
  const slice = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  return { slice, pages, page: safePage, total };
}

export default function Pagination({ page, pages, onChange, total }) {
  if (pages <= 1) return null;
  const arr = [];
  for (let i = 1; i <= pages; i++) arr.push(i);
  return (
    <div className="flex items-center justify-between mt-4 text-xs text-zinc-500" data-testid="pagination">
      <span>{total} total • Page {page} of {pages}</span>
      <div className="flex gap-1">
        <button disabled={page<=1} onClick={()=>onChange(page-1)} className="px-2 py-1 border border-zinc-200 rounded disabled:opacity-40" data-testid="page-prev"><ChevronLeft className="w-3 h-3" /></button>
        {arr.slice(Math.max(0, page-3), Math.min(pages, page+2)).map(p => (
          <button key={p} onClick={()=>onChange(p)} className={`px-2.5 py-1 border rounded font-mono ${p===page?"bg-zinc-950 text-white border-zinc-950":"border-zinc-200"}`} data-testid={`page-${p}`}>{p}</button>
        ))}
        <button disabled={page>=pages} onClick={()=>onChange(page+1)} className="px-2 py-1 border border-zinc-200 rounded disabled:opacity-40" data-testid="page-next"><ChevronRight className="w-3 h-3" /></button>
      </div>
    </div>
  );
}
