import type { ReactNode } from "react";

/** Navy brand bar with the gold bottom border, shared by customer and admin pages. */
export default function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="no-print sticky top-0 z-40 border-b-4 border-gold bg-navy text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-3 py-3 sm:px-6 md:flex-row">
        <div className="flex w-full items-center gap-3 md:w-auto">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold text-xl font-extrabold text-navy shadow-md">
            SK
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-none tracking-tight sm:text-xl">
              SK <span className="text-gold">Smart Print</span>
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-300 sm:text-xs">
              SK SERVICE CENTRE • அத்தாணி, Aranthangi
            </p>
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
