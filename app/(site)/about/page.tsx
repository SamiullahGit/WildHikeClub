import { Compass, Flame, Instagram, Mail, MapPin, Mountain, Phone, Route, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { T } from "@/components/LocaleProvider";
import { SITE } from "@/lib/config";
import type { DictKey } from "@/lib/i18n";

export const metadata: Metadata = { title: "About us & FAQ" };

const WHAT_WE_DO: { icon: LucideIcon; title: DictKey; text: DictKey }[] = [
  { icon: Mountain, title: "about.do1t", text: "about.do1" },
  { icon: Route, title: "about.do2t", text: "about.do2" },
  { icon: Flame, title: "about.do3t", text: "about.do3" },
  { icon: Compass, title: "about.do4t", text: "about.do4" },
];

const FOUNDERS: { name: string; photo: string; role: DictKey; study: string }[] = [
  { name: "Muhammad Imran", photo: "/founders/muhammad-imran.jpg", role: "about.founder", study: "Chemical Engineering · NUST" },
  { name: "Asadullah Khan", photo: "/founders/asadullah-khan.jpg", role: "about.cofounder", study: "NUST Business School" },
  { name: "Muhammad Abu Bakr Khan", photo: "/founders/muhammad-abu-bakr-khan.jpg", role: "about.cofounder", study: "BS Mathematics · NUST" },
];

const FAQ: [DictKey, DictKey][] = [
  ["faq.1q", "faq.1a"],
  ["faq.2q", "faq.2a"],
  ["faq.3q", "faq.3a"],
];

/** About page: kept short on purpose. Who we are → what we do → vision → founders → contact → FAQ. */
export default function AboutPage() {
  const { phone, email, location } = SITE.contact;
  return (
    <section className="sec about">
      <header className="about-hero">
        <div className="about-hero-text">
          <h1>
            <T k="about.title" />
          </h1>
          <p className="about-lead">
            <T k="about.lead" />
          </p>
        </div>
        {/* Our own trip photos: decorative, the text says what the club is */}
        <div className="about-collage" aria-hidden="true">
          <img className="c1" src="/photos/kumrat-group.jpg" alt="" />
          <img className="c2" src="/photos/mushkpuri.jpg" alt="" />
          <img className="c3" src="/photos/margalla-trail-5.jpg" alt="" />
          <span className="about-pin">
            <MapPin /> NUST, Islamabad
          </span>
        </div>
      </header>

      <h2 className="about-h2">
        <T k="about.do" />
      </h2>
      <ul className="about-do">
        {WHAT_WE_DO.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <span className="about-do-icon" aria-hidden="true">
              <Icon />
            </span>
            <h3>
              <T k={title} />
            </h3>
            <p>
              <T k={text} />
            </p>
          </li>
        ))}
      </ul>

      <section className="about-vision" aria-labelledby="vision">
        <h2 id="vision">
          <T k="about.visionTitle" />
        </h2>
        <p>
          <T k="about.vision" />
        </p>
      </section>

      <h2 className="about-h2">
        <T k="about.founders" />
      </h2>
      <ul className="founders">
        {FOUNDERS.map((f) => (
          <li key={f.name} className="founder">
            <img className="founder-photo" src={f.photo} alt={f.name} width={160} height={160} loading="lazy" />
            <h3>{f.name}</h3>
            <p className="founder-role">
              <T k={f.role} />
            </p>
            <p className="founder-study">{f.study}</p>
          </li>
        ))}
      </ul>

      <h2 className="about-h2" id="contact">
        <T k="about.contact" />
      </h2>
      <ul className="contact-list">
        <li>
          <Phone aria-hidden />
          <div className="contact-item">
            <span className="contact-label">
              <T k="about.phone" />
            </span>
            <a href={`tel:${phone.replace(/\s/g, "")}`} dir="ltr">
              {phone}
            </a>
          </div>
        </li>
        <li>
          <Mail aria-hidden />
          <div className="contact-item">
            <span className="contact-label">
              <T k="about.email" />
            </span>
            <a href={`mailto:${email}`} dir="ltr">
              {email}
            </a>
          </div>
        </li>
        <li>
          <MapPin aria-hidden />
          <div className="contact-item">
            <span className="contact-label">
              <T k="about.location" />
            </span>
            <span dir="ltr">{location}</span>
          </div>
        </li>
        <li>
          <Instagram aria-hidden />
          <div className="contact-item">
            <span className="contact-label">Instagram</span>
            <a href={SITE.instagram} target="_blank" rel="noopener noreferrer" dir="ltr">
              @wildhikeclub
            </a>
          </div>
        </li>
      </ul>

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
