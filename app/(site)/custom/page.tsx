import type { Metadata } from "next";
import { CustomTripForm } from "@/components/CustomTripForm";
import { T } from "@/components/LocaleProvider";

export const metadata: Metadata = { title: "Plan a Custom Trip" };

export default function CustomPage() {
  return (
    <section className="sec">
      <h2><T k="custom.title" /></h2>
      <p><T k="custom.desc" /></p>
      <CustomTripForm />
    </section>
  );
}
