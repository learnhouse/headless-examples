"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useThemeMeta } from "./theme-provider";

const VRScene = dynamic(() => import("./vr-scene"), { ssr: false });

function BackToDemos() {
  return (
    <Link href="/" className="demo-back">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      <span>All demos</span>
    </Link>
  );
}

export default function ThemeShell({ children }: { children: ReactNode }) {
  const meta = useThemeMeta();

  if (meta.id === "mobile") {
    return (
      <div className="shell shell--mobile">
        <BackToDemos />
        <div className="phone">
          <div className="phone__side phone__side--btn1" />
          <div className="phone__side phone__side--btn2" />
          <div className="phone__side phone__side--btn3" />
          <div className="phone__side phone__side--power" />
          <div className="phone__frame">
            <div className="phone__notch">
              <span className="phone__notch-cam" />
            </div>
            <div className="phone__statusbar">
              <span>9:41</span>
              <span className="phone__statusbar-icons">
                <svg width="14" height="10" viewBox="0 0 14 10" fill="currentColor"><rect x="0" y="6" width="2" height="4" rx="0.5"/><rect x="4" y="4" width="2" height="6" rx="0.5"/><rect x="8" y="2" width="2" height="8" rx="0.5"/><rect x="12" y="0" width="2" height="10" rx="0.5"/></svg>
                <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M1 4 Q7 -1 13 4"/><path d="M3 6 Q7 3 11 6"/><circle cx="7" cy="8" r="0.8" fill="currentColor"/></svg>
                <svg width="22" height="10" viewBox="0 0 22 10" fill="none" stroke="currentColor" strokeWidth="1"><rect x="0.5" y="0.5" width="18" height="9" rx="2"/><rect x="2" y="2" width="13" height="6" rx="0.5" fill="currentColor"/><rect x="20" y="3" width="1.5" height="4" rx="0.5" fill="currentColor"/></svg>
              </span>
            </div>
            <div className="phone__screen">{children}</div>
            <div className="phone__home" />
          </div>
        </div>
      </div>
    );
  }

  if (meta.id === "vr") {
    return (
      <div className="shell shell--vr">
        <VRScene>{children}</VRScene>
        <BackToDemos />
      </div>
    );
  }

  return (
    <div className={`shell shell--${meta.id}`}>
      <BackToDemos />
      {children}
    </div>
  );
}
