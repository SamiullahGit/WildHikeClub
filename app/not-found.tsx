import Link from "next/link";
import { T } from "@/components/LocaleProvider";
import { LogoMark } from "@/components/Logo";
import SiteLayout from "./(site)/layout";

// Rendered inside the normal site layout so visitors keep the menu, footer and skip link (H3, H9).
export default function NotFound() {
  return (
    <SiteLayout>
      <section className="sec" style={{ textAlign: "center", paddingTop: 96 }}>
        <LogoMark size={72} className="" />
        <h1 style={{ marginTop: 18 }}>
          <T k="nf.title" />
        </h1>
        <p className="meta">
          <T k="nf.desc" />
        </p>
        <div className="nf-links">
          <Link className="btn" href="/">
            <T k="nf.home" />
          </Link>
          <Link className="btn g" href="/hikes">
            <T k="nav.hikes" />
          </Link>
          <Link className="btn g" href="/tours">
            <T k="nav.tours" />
          </Link>
          <Link className="btn g" href="/search">
            <T k="nf.search" />
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
}
