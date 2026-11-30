"use client";

import React from "react";
import { TNPSCWizardGameInterface } from "../components/game/TNPSCWizardGameInterface";

export default function TNPSCWizardEntry() {
  return (
    <main
      className="relative w-full min-h-screen lg:h-screen overflow-x-hidden lg:overflow-hidden bg-[#0F0320] text-[#FFF8DC] select-none"
      role="main"
    >
      <TNPSCWizardGameInterface />
    </main>
  );
}
