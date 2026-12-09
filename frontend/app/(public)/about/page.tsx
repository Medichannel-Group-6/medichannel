import Link from "next/link";
import { Card } from "@/components/ui/Card";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold text-blue-800">
          Lanka Care Hospital
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          About our hospital
        </h1>
        <p className="mt-4 text-base leading-7 text-slate-600">
          We bring patients and healthcare professionals together through
          thoughtful, accessible care in Colombo. MediChannel makes it easier
          to discover doctors, review clinic sessions, and stay informed.
        </p>
      </header>

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <p className="text-sm font-semibold text-blue-800">Our mission</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">
            Care centred on people
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            We aim to make trusted healthcare easier to access by helping each
            patient connect with the right care team and understand their next
            steps.
          </p>
        </Card>
        <Card>
          <p className="text-sm font-semibold text-blue-800">Our approach</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">
            Clear, connected care
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            From in-person clinic visits to online consultations, we focus on
            respectful service, clear information, and continuity throughout
            the patient journey.
          </p>
        </Card>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold text-slate-900">
          Find the care you need
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Card>
            <h3 className="font-semibold text-slate-900">
              Doctors and specialisations
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Explore our doctor directory and browse areas of care.
            </p>
            <Link
              href="/doctors"
              className="mt-4 inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              Find a doctor
            </Link>
          </Card>
          <Card>
            <h3 className="font-semibold text-slate-900">
              Hospital information
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Read the latest patient and visitor notices from our hospital.
            </p>
            <Link
              href="/notices"
              className="mt-4 inline-flex min-h-10 items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Read notices
            </Link>
          </Card>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold text-slate-900">Visit or contact us</h2>
        <Card className="mt-5">
          <address className="not-italic text-sm leading-7 text-slate-700">
            <p className="font-semibold text-slate-900">
              Lanka Care Hospital
            </p>
            <p>Colombo 05, Sri Lanka</p>
            <p>
              Phone:{" "}
              <a className="font-medium text-blue-800 hover:underline" href="tel:+94115550100">
                +94 11 555 0100
              </a>
            </p>
            <p>
              Email:{" "}
              <a
                className="font-medium text-blue-800 hover:underline"
                href="mailto:info@lankacare.example"
              >
                info@lankacare.example
              </a>
            </p>
          </address>
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Contact details are fictional demonstration information.
          </p>
        </Card>
      </section>
    </div>
  );
}
