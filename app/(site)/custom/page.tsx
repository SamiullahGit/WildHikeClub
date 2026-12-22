import type { Metadata } from "next";
import { CustomTripForm } from "@/components/CustomTripForm";
import { T } from "@/components/LocaleProvider";

export const metadata: Metadata = { title: "Plan a Custom Trip" };

export default function CustomPage() {
  return (
    <section className="sec">
      <h1><T k="custom.title" /></h1>
      <p><T k="custom.desc" /></p>
      <CustomTripForm />
    </section>
  );
}
