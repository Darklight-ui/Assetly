import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Boxes,
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
} from "lucide-react";

const features = [
  {
    icon: Boxes,
    title: "One source of truth",
    desc: "Keep quantities, serial numbers, categories and purchase details organized.",
  },
  {
    icon: QrCode,
    title: "QR-ready asset tags",
    desc: "Give every item a durable HTTPS link to its approved digital record.",
  },
  {
    icon: Activity,
    title: "A clear history",
    desc: "See who changed a record and when, with a traceable audit timeline.",
  },
  {
    icon: MapPin,
    title: "Know where it lives",
    desc: "Track locations, departments and the people responsible for each asset.",
  },
];

const steps = [
  [
    "01",
    "Create your inventory",
    "Add an asset manually and capture its tag, quantity, cost and condition.",
  ],
  [
    "02",
    "Attach a QR tag",
    "Print a label that opens a secure, public-safe asset page.",
  ],
  [
    "03",
    "Keep the record current",
    "Update condition, custody and maintenance with a traceable history.",
  ],
];

const included = [
  "Asset records and condition tracking",
  "QR tag links",
  "Basic inventory overview",
  "One organization location",
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-blue-500">
            <Boxes size={19} />
          </span>
          assetly<span className="text-blue-400">.</span>
        </Link>
        <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          <a href="#features" className="hover:text-white">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-white">
            How it works
          </a>
          <a href="#pricing" className="hover:text-white">
            Pricing
          </a>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="px-3 py-2 text-sm text-slate-300 hover:text-white"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 hover:bg-blue-400"
          >
            Start tracking free <ArrowRight className="ml-1 inline" size={15} />
          </Link>
        </div>
      </nav>

      <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-14 lg:grid-cols-[1.05fr_.95fr] lg:px-10 lg:pb-32 lg:pt-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-400/10 px-3 py-1.5 text-xs font-medium text-blue-300">
            <span className="size-1.5 rounded-full bg-blue-400" />
            Inventory clarity for modern teams
          </div>
          <h1 className="mt-7 max-w-2xl text-5xl font-semibold leading-[1.04] tracking-[-.055em] sm:text-6xl lg:text-7xl">
            Every Asset.
            <br />
            <span className="bg-gradient-to-r from-blue-300 to-blue-600 bg-clip-text text-transparent">
              Accounted For.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-400">
            Track every item your business owns — from laptops to furniture — with
            quantities, condition, location, and full history. Know what you have, where
            it is, and what state it&apos;s in.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="rounded-xl bg-blue-500 px-5 py-3.5 text-sm font-semibold shadow-lg shadow-blue-950/40 hover:-translate-y-0.5 hover:bg-blue-400"
            >
              Start Tracking Free <ArrowRight className="ml-2 inline" size={16} />
            </Link>
            <a
              href="#how-it-works"
              className="rounded-xl border border-white/10 bg-white/[.04] px-5 py-3.5 text-sm font-semibold text-slate-200 hover:bg-white/[.08]"
            >
              See How It Works
            </a>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <span>
              <CheckCircle2 className="mr-1 inline text-blue-400" size={14} />
              Built for teams
            </span>
            <span>
              <CheckCircle2 className="mr-1 inline text-blue-400" size={14} />
              NGN-ready
            </span>
            <span>
              <CheckCircle2 className="mr-1 inline text-blue-400" size={14} />
              QR asset tags
            </span>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-blue-600/10 blur-3xl" />
          <div className="relative rounded-3xl border border-white/10 bg-[#0d121d]/90 p-4 shadow-2xl shadow-black/40 sm:p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-xs text-slate-500">WORKSPACE / INVENTORY</p>
                <h2 className="mt-1 text-lg font-semibold">Asset overview</h2>
              </div>
              <span className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
                Live workspace
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 py-5">
              <Metric label="Total assets" value="248" note="Across 3 locations" />
              <Metric label="Good condition" value="219" note="88.3% of inventory" />
              <Metric label="Needs attention" value="12" note="Repair or inspect" />
              <Metric
                label="Total recorded value"
                value="₦18.4m"
                note="Purchase cost estimate"
              />
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111827] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Recently updated</p>
                  <p className="mt-1 text-xs text-slate-500">
                    A preview of your inventory workspace
                  </p>
                </div>
                <span className="text-xs text-blue-300">View inventory ↗</span>
              </div>
              <PreviewRow
                initials="LT"
                name="MacBook Pro 14”"
                meta="IT equipment · HQ / Floor 2"
                tag="AST-00042"
                status="Good"
              />
              <PreviewRow
                initials="CH"
                name="Ergonomic office chair"
                meta="Furniture · HQ / Floor 1"
                tag="AST-00087"
                status="Good"
              />
              <PreviewRow
                initials="PR"
                name="Laser printer"
                meta="Office equipment · Branch B"
                tag="AST-00104"
                status="Repair"
              />
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-400/20 bg-blue-400/[.06] p-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300">
                <QrCode size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Scan. Identify. Update.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Every tag links to an approved asset record.
                </p>
              </div>
              <ShieldCheck className="text-blue-300" size={20} />
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className="border-y border-white/[.07] bg-white/[.015] py-20"
      >
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-blue-300">
            Inventory, without the guesswork
          </p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            The details matter. Keep all of them in one place.
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="rounded-2xl border border-white/[.08] bg-[#0d121d] p-5 hover:border-blue-400/30"
              >
                <div className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-300">
                  <feature.icon size={20} />
                </div>
                <h3 className="mt-5 font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{feature.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto grid max-w-7xl gap-10 px-6 py-20 lg:grid-cols-2 lg:px-10"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-blue-300">
            How it works
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            From spreadsheet to accountable inventory.
          </h2>
          <p className="mt-4 max-w-lg leading-7 text-slate-400">
            Start with the essentials. Add assets, record their condition and location,
            then attach QR tags so your team can identify items quickly.
          </p>
        </div>
        <div className="space-y-4">
          {steps.map(([number, title, description]) => (
            <div
              key={number}
              className="flex gap-4 rounded-2xl border border-white/[.08] p-5"
            >
              <span className="font-mono text-sm text-blue-300">{number}</span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="pricing"
        className="border-y border-white/[.07] bg-white/[.015] py-20"
      >
        <div className="mx-auto max-w-7xl px-6 text-center lg:px-10">
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-blue-300">
            Straightforward start
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            Start free. Scale when you&apos;re ready.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-400">
            Begin with one workspace and core inventory tracking. Business pricing and
            limits should be configured by the platform administrator before launch.
          </p>
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-blue-400/25 bg-[#0d121d] p-7 text-left">
            <p className="text-sm font-medium text-slate-300">Free workspace</p>
            <p className="mt-3 text-4xl font-semibold">
              ₦0<span className="text-sm font-normal text-slate-500"> / month</span>
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
              {included.map((item) => (
                <li key={item}>
                  <CheckCircle2 className="mr-2 inline text-blue-300" size={16} />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/register"
              className="mt-7 block rounded-xl bg-blue-500 px-4 py-3 text-center text-sm font-semibold hover:bg-blue-400"
            >
              Create free workspace
            </Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <Link href="/" className="font-semibold text-slate-300">
          assetly.
        </Link>
        <p>Designed for teams that take care of what they own.</p>
        <p>NGN-ready · Nigeria first</p>
      </footer>
    </main>
  );
}

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{note}</p>
    </div>
  );
}

function PreviewRow({
  initials,
  name,
  meta,
  tag,
  status,
}: {
  initials: string;
  name: string;
  meta: string;
  tag: string;
  status: string;
}) {
  return (
    <div className="mt-4 flex items-center gap-3 border-t border-white/[.06] pt-4">
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/[.06] text-xs font-semibold text-slate-300">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="mt-1 truncate text-[11px] text-slate-500">{meta}</p>
      </div>
      <div className="hidden text-right sm:block">
        <p className="font-mono text-[10px] text-slate-400">{tag}</p>
        <p
          className={`mt-1 text-[10px] ${
            status === "Good" ? "text-emerald-300" : "text-amber-300"
          }`}
        >
          {status}
        </p>
      </div>
    </div>
  );
}
