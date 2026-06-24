import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Calendar, FileText, Users, Sparkles, Check, BarChart3 } from "lucide-react";

const features = [
  { icon: Calendar, title: "Bookings & Calendar", desc: "Multi-employee scheduling with conflict detection and custom event types per business." },
  { icon: FileText, title: "Invoices with Approval", desc: "Manager drafts, admin approves. Edit history, version tracking, branded PDF export." },
  { icon: Users, title: "Client CRM", desc: "Tagged client list, repeat-customer insights, full booking history per client." },
  { icon: Sparkles, title: "Custom Fields", desc: "Configure event-type specific fields. Decoration, catering, DJ — your business, your data." },
  { icon: BarChart3, title: "Reports", desc: "Revenue, bookings, employee performance, cancellation analytics — exportable to CSV/PDF." },
  { icon: Check, title: "Multi-Role Teams", desc: "Admin, Manager, Employee, Viewer. Granular permissions, audit trail on every action." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white text-zinc-950">
      {/* Nav */}
      <nav className="border-b border-zinc-200 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="font-display text-lg tracking-tight" data-testid="brand-logo">eventOS</Link>
          <div className="flex items-center gap-3">
            <Link to="/login" data-testid="nav-login"><Button variant="ghost" className="text-sm">Sign in</Button></Link>
            <Link to="/register" data-testid="nav-signup"><Button className="bg-zinc-950 hover:bg-zinc-800 text-white text-sm rounded-md">Start free <ArrowRight className="ml-1 w-4 h-4" /></Button></Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative grid-bg">
        <div className="max-w-7xl mx-auto px-6 py-24 lg:py-32">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-zinc-500 mb-6">
              <span className="w-8 h-px bg-zinc-400" /> Built for event service businesses
            </span>
            <h1 className="font-display text-5xl lg:text-7xl tracking-tighter leading-[1.02] mb-6">
              Run your event<br />
              <span className="text-zinc-400">studio</span> like a business.
            </h1>
            <p className="text-lg text-zinc-600 max-w-2xl leading-relaxed mb-10">
              The operating system for makeup artists, decorators, DJs, caterers, and event planners. Bookings, invoices with approvals, client CRM — one premium platform.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" data-testid="hero-cta"><Button size="lg" className="bg-zinc-950 hover:bg-zinc-800 text-white rounded-md h-12 px-7">Start free trial<ArrowRight className="ml-2 w-4 h-4" /></Button></Link>
              <Link to="/login"><Button size="lg" variant="outline" className="border-zinc-300 rounded-md h-12 px-7">Sign in</Button></Link>
            </div>
            <div className="mt-12 flex items-center gap-6 text-xs text-zinc-500 font-mono">
              <span>NO CREDIT CARD</span><span>•</span><span>UNLIMITED BOOKINGS</span><span>•</span><span>BRANDED INVOICES</span>
            </div>
          </div>
        </div>
      </section>

      {/* Bento features */}
      <section className="border-t border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 py-24">
          <div className="mb-16 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.15em] text-zinc-500 mb-3">Platform</p>
            <h2 className="font-display text-4xl lg:text-5xl tracking-tight">Everything for the booking-to-paid lifecycle.</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-zinc-200 border border-zinc-200">
            {features.map((f, i) => (
              <div key={i} className="bg-white p-8 card-hover" data-testid={`feature-${i}`}>
                <f.icon className="w-5 h-5 mb-6 text-zinc-950" strokeWidth={1.5} />
                <h3 className="font-display text-xl mb-2">{f.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-zinc-200 bg-zinc-50">
        <div className="max-w-4xl mx-auto px-6 py-24 text-center">
          <h2 className="font-display text-4xl lg:text-5xl tracking-tight mb-6">Ready to upgrade the way you book?</h2>
          <p className="text-zinc-600 mb-8">Sign up in 60 seconds. Bring your team. Send your first branded invoice today.</p>
          <Link to="/register"><Button size="lg" className="bg-zinc-950 hover:bg-zinc-800 text-white rounded-md h-12 px-8" data-testid="bottom-cta">Get started <ArrowRight className="ml-2 w-4 h-4" /></Button></Link>
        </div>
      </section>

      <footer className="border-t border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span className="font-display text-zinc-950">eventOS</span>
          <span>© 2026 • Built for service-led event businesses</span>
        </div>
      </footer>
    </div>
  );
}
