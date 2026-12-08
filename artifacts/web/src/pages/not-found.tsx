import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import MobileNav from "@/components/MobileNav";
import Seo from "@/components/Seo";
import siteSeo from "@/data/site-seo.json";
import sunnyLogo from "@assets/image_1775118121182.png";

export default function NotFound() {
  const meta = siteSeo.pages["/404"];
  return (
    <div className="min-h-screen bg-[#f5f5f7] font-sans text-slate-950">
      <Seo title={meta.title} description={meta.description} path="/404" />
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img src={sunnyLogo} alt="Sunny Electronics Corp." width={48} height={36} className="h-11 w-auto" />
            <span className="font-display text-lg font-bold">Sunny Electronics Corp.</span>
          </Link>
          <MobileNav />
        </div>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col items-start px-5 py-20">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">404</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-4 text-base leading-7 text-slate-700">
          That address is not on sunnykr.com. Use the links below to get back to the catalog or send a request to Sunny.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/">Home</Link>
          </Button>
          <Button variant="outline" className="bg-white" asChild>
            <Link href="/products">Products</Link>
          </Button>
          <Button variant="outline" className="bg-white" asChild>
            <Link href="/legal#contact">Contact</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
