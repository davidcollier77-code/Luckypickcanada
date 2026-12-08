"use client";

import DailyResonance from "../../components/DailyResonance";
import LuckyMeterEvidence from "../../components/LuckyMeterEvidence";

export default function LuckyMeterClient() {
  return (
    <div className="flex flex-col min-h-screen bg-linear-to-b from-slate-900 via-indigo-950 to-slate-900">
      <DailyResonance />
      {/* Opt-in only: the panel renders nothing at all on a normal visit. */}
      <LuckyMeterEvidence />
      <div className="lucky-meter-note max-w-2xl text-center px-6 py-12 text-white/80 z-10 mt-auto mb-8 mx-auto">
        <h2 className="text-xl font-bold mb-4 text-amber-400">Discover Your Canadian Daily Luck</h2>
        <p className="text-sm md:text-base leading-relaxed">
          Pause for a moment and discover today’s resonance. Your Luck Generator reveals a fresh reading for the day, along with a little inspiration for what might be ahead.
        </p>
      </div>
    </div>
  );
}
