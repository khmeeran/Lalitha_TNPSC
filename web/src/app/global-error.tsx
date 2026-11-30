"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0F0320] text-[#FFF8DC] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-slate-900 border-2 border-amber-500/60 rounded-3xl p-6 text-center space-y-4">
          <h1 className="text-xl font-black text-amber-200">TNPSC Quest Recovery</h1>
          <p className="text-sm text-slate-300">
            An unexpected application error occurred{error?.digest ? ` (${error.digest})` : ""}. Your saved study records remain safe.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black"
            >
              Reload View
            </button>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-xl bg-slate-800 border border-amber-500/40 text-amber-200 text-xs font-bold"
            >
              Sanctuary Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
