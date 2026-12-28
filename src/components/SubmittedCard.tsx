"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

export default function SubmittedCard() {
  const { token } = useParams<{ token: string }>();

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-gold bg-white text-center shadow-xl">
      <div className="bg-navy px-5 py-4 text-white">
        <h2 className="text-base font-extrabold">Request Sent / அனுப்பப்பட்டது</h2>
        <p className="text-[11px] text-gold">SK SERVICE CENTRE</p>
      </div>
      <div className="flex flex-col items-center p-6">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-600">
          <i className="fa-solid fa-circle-check"></i>
        </div>
        <p className="text-xs font-bold uppercase text-slate-500">Your token number</p>
        <p className="mt-2 rounded-xl bg-gold px-5 py-2 font-mono text-3xl font-extrabold text-navy">{token}</p>
        <p className="mt-4 text-sm text-slate-600">
          Quote this number at the shop. They will print your document once they have reviewed it.
        </p>
        <Link
          href="/"
          className="mt-5 w-full rounded-xl bg-royal py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
        >
          Send another file
        </Link>
      </div>
    </div>
  );
}
