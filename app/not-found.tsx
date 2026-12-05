import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <section className="sec" style={{ textAlign: "center", paddingTop: 120 }}>
      <LogoMark size={72} className="" />
      <h2 style={{ marginTop: 18 }}>Off the trail</h2>
      <p className="meta">We couldn&apos;t find that page.</p>
      <Link className="btn" href="/">
        Back to base camp
      </Link>
    </section>
  );
}
