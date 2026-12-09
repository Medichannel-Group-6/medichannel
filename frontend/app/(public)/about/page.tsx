import Link from "next/link";

export const dynamic = "force-dynamic";

/** Introduces the fictional Lanka Care Hospital and its MediChannel services. */
export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
      <header className="rounded-2xl bg-gradient-to-br from-teal-900 to-cyan-800 p-6 text-white sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-100">About us</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Lanka Care Hospital</h1>
        <p className="mt-4 max-w-3xl text-lg leading-7 text-teal-50">
          A fictional Colombo hospital focused on accessible, thoughtful care. MediChannel helps patients find specialists, book appointments, and follow session progress.
        </p>
      </header>

      <section aria-labelledby="mission-title" className="mt-8">
        <h2 id="mission-title" className="text-2xl font-semibold text-slate-900">Our mission</h2>
        <p className="mt-3 max-w-3xl leading-7 text-slate-700">
          We aim to make the journey to care clearer and more convenient, while keeping compassionate, patient-centred service at the heart of every visit.
        </p>
      </section>

      <section aria-labelledby="care-title" className="mt-8">
        <h2 id="care-title" className="text-2xl font-semibold text-slate-900">Care highlights</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Specialist care", "Browse doctors across a range of medical specialisations."],
            ["Flexible sessions", "Choose an in-person visit or an online consultation."],
            ["Clear updates", "Follow appointment progress and hospital notices in one place."],
          ].map(([title, description]) => (
            <li key={title} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="visit-title" className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-7">
        <h2 id="visit-title" className="text-2xl font-semibold text-slate-900">Visit or contact us</h2>
        <address className="mt-3 not-italic leading-7 text-slate-700">
          Lanka Care Hospital<br />
          100 Care Avenue, Colombo 05, Sri Lanka<br />
          Phone: +94 11 555 0100<br />
          Email: info@lankacare.test
        </address>
      </section>

      <nav aria-label="Explore MediChannel" className="mt-8 flex flex-wrap gap-3">
        <Link href="/doctors" className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800">
          Find a doctor
        </Link>
        <Link href="/notices" className="inline-flex min-h-11 items-center rounded-lg border border-teal-700 px-5 font-semibold text-teal-800 hover:bg-teal-50">
          View notices
        </Link>
      </nav>
    </main>
  );
}
