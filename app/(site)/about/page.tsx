import type { Metadata } from "next";
import { T } from "@/components/LocaleProvider";
import type { DictKey } from "@/lib/i18n";

export const metadata: Metadata = { title: "About & FAQ" };

const FAQ: [DictKey, DictKey][] = [
  ["faq.1q", "faq.1a"],
  ["faq.2q", "faq.2a"],
  ["faq.3q", "faq.3a"],
];

export default function AboutPage() {
  return (
    <section className="sec">
      <h1>
        <T k="about.title" />
      </h1>
      <p>
        <T k="about.desc" />
      </p>
      <div className="note">
        <strong>
          <T k="about.safety" />
        </strong>{" "}
        <T k="about.safetyText" />
      </div>
      <h2 className="faq-title" id="faq">
        <T k="about.faq" />
      </h2>
      {FAQ.map(([q, a], i) => (
        <details className="q" key={q} open={i === 0}>
          <summary>
            <T k={q} />
          </summary>
          <p className="meta">
            <T k={a} />
          </p>
        </details>
      ))}
    </section>
  );
}
