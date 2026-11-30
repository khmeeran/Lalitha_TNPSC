import React from "react";
import Link from "next/link";
import { Compass, Home, Layers } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0F0320] text-[#FFF8DC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-slate-900/95 border-2 border-amber-500/50 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center">
          <Compass className="w-8 h-8 text-amber-400" />
        </div>
        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
            404 • Scroll Not Found
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-amber-100 mt-2">
            This chamber does not exist
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            The link you opened is unavailable or moved. Use the shortcuts below to return to active study modes.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Sanctuary Home</span>
          </Link>
          <Link
            href="/practice"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Layers className="w-4 h-4" />
            <span>Subject Tests</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
