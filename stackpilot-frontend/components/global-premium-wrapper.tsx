"use client";

import { ReactNode } from "react";
import { PremiumCursor } from "./landing/premium-cursor";

interface GlobalPremiumWrapperProps {
  children: ReactNode;
}

export function GlobalPremiumWrapper({ children }: GlobalPremiumWrapperProps) {
  return (
    <>
      <PremiumCursor />
      <div className="premium-global-wrapper">{children}</div>
    </>
  );
}
