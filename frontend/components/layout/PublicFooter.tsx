/** Site footer with fictional hospital contact information. */
export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="font-medium text-slate-800">Lanka Care Hospital, Colombo</p>
        <address className="not-italic">
          <a className="hover:text-blue-800" href="tel:+94115550100">
            +94 11 555 0100
          </a>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <a
            className="hover:text-blue-800"
            href="mailto:info@lankacare.example"
          >
            info@lankacare.example
          </a>
        </address>
      </div>
    </footer>
  );
}
