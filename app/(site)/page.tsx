import Link from "next/link";
import { HeroSearch } from "@/components/HeroSearch";
import { HeroSlideshow } from "@/components/HeroSlideshow";
import { T } from "@/components/LocaleProvider";
import { LogoMark } from "@/components/Logo";
import { NextHikeCard } from "@/components/NextHikeCard";
import { CurrencyCode } from "@/components/Price";
import { TripGrid } from "@/components/TripCard";
import { QuizButton } from "@/components/TripQuiz";
import { getPublishedTrips, pickNextHike } from "@/lib/data";
import { IMAGES } from "@/lib/fallback-data";
import type { DictKey } from "@/lib/i18n";

export const revalidate = 60;

const STATS: { value: string; label: DictKey }[] = [
  { value: "140+", label: "stats.treks" },
  { value: "4,800m", label: "stats.pass" },
  { value: "12–18", label: "stats.group" },
  { value: "4.9★", label: "stats.rating" },
];

const WHY: [DictKey, DictKey][] = [
  ["why.1t", "why.1d"],
  ["why.2t", "why.2d"],
  ["why.3t", "why.3d"],
  ["why.4t", "why.4d"],
];

const CATS: { href: string; img: string; title: DictKey; desc: DictKey }[] = [
  { href: "/hikes", img: IMAGES.margalla, title: "cat.day", desc: "cat.dayDesc" },
  { href: "/tours", img: IMAGES.hunza, title: "cat.tours", desc: "cat.toursDesc" },
  { href: "/custom", img: IMAGES.skardu, title: "cat.custom", desc: "cat.customDesc" },
];

export default async function HomePage() {
  const trips = await getPublishedTrips();
  const nextTrip = pickNextHike(trips);

  return (
    <>
      <section className="hero">
        <HeroSlideshow />
        <div className="in">
          <LogoMark className="hl" size={96} title="WILD Hike Club emblem" />
          <h1>WILD HIKE CLUB</h1>
          <p>
            <T k="hero.subtitle" />
          </p>
          <HeroSearch />
          <div className="hero-links">
            <QuizButton />
            <Link className="hero-link" href="/custom">
              <T k="hero.groupTrip" />
            </Link>
          </div>
        </div>
        {nextTrip ? <NextHikeCard trip={nextTrip} /> : null}
      </section>

      <section className="sec">
        <div className="section-heading">
          <div>
            <h2>
              <T k="home.upcoming" />
            </h2>
            <p>
              <CurrencyCode />
            </p>
          </div>
          <Link className="text-link" href="/tours">
            <T k="home.viewAll" />
          </Link>
        </div>
        {trips.length ? (
          <TripGrid trips={trips} />
        ) : (
          <p className="meta">
            <T k="home.noTrips" />
          </p>
        )}
      </section>

      <section className="sec">
        <h2>
          <T k="home.explore" />
        </h2>
        <p>
          <T k="home.exploreDesc" />
        </p>
        <div className="cats">
          {CATS.map((c) => (
            <Link key={c.href} className="cat" href={c.href}>
              <img src={c.img} alt="" loading="lazy" />
              <div>
                <h3>
                  <T k={c.title} />
                </h3>
                <span>
                  <T k={c.desc} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <div className="stats">
        {STATS.map((s) => (
          <div key={s.label}>
            <b dir="ltr">{s.value}</b>
            <span>
              <T k={s.label} />
            </span>
          </div>
        ))}
      </div>

      <section className="sec">
        <h2>
          <T k="why.title" />
        </h2>
        <p>
          <T k="why.desc" />
        </p>
        <div className="why">
          {WHY.map(([title, desc]) => (
            <div key={title}>
              <b>
                <T k={title} />
              </b>
              <span>
                <T k={desc} />
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
