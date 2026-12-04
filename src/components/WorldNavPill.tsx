"use client";

import React from "react";
import Link from "next/link";

export interface WorldNavPillProps {
  currentPath: "/" | "/rome" | "/art-db" | "/items";
}

const IS_ROME_ROOT = process.env.NEXT_PUBLIC_ROOT_WORLD === "rome";

const NAV_ITEMS: { href: "/" | "/rome" | "/art-db" | "/items"; label: string }[] = IS_ROME_ROOT
  ? [
      { href: "/", label: "Urbs Aeterna (Rome)" },
      { href: "/art-db", label: "Art Database" },
      { href: "/items", label: "Roman Items (240)" },
    ]
  : [
      { href: "/", label: "Villa Rustica" },
      { href: "/rome", label: "Urbs Aeterna (Rome)" },
      { href: "/art-db", label: "Art Database" },
      { href: "/items", label: "Roman Items (240)" },
    ];

/**
 * Compact semantic `<nav aria-label="Primary">` world switcher (`< 12%` viewport height,
 * native links in Tab order, and `aria-current="page"` indicator per `modern-web-guidance` `navbar`).
 */
export default function WorldNavPill({ currentPath }: WorldNavPillProps) {
  return (
    <header className="glade-world-header">
      <nav aria-label="Primary" className="glade-world-nav">
        <ul className="glade-world-list">
          {NAV_ITEMS.map((item) => {
            const active = item.href === currentPath;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="glade-world-link"
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
