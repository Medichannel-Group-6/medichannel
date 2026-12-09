import Link from "next/link";
import { Card } from "@/components/ui/Card";

export default function HomePage() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-5xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <Card className="w-full text-center">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Welcome to MediChannel
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-600">
          Find a doctor and manage your care with Lanka Care Hospital.
        </p>
        <Link
          href="/doctors"
          className="mt-6 inline-flex min-h-10 items-center justify-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          Find a doctor
        </Link>
      </Card>
    </section>
  );
}
