"use client";

import Link from "next/link";
import { useId, useRef } from "react";

/** A button that opens a list of links under the top bar. Esc and a click outside close it natively. */
export function SiteMenu({
  label,
  links,
  className = "",
}: {
  label: string;
  links: { href: string; label: string }[];
  className?: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // The bar is lower on the page when the stale data notice is above it.
  function place() {
    const bar = button.current?.closest("header")?.getBoundingClientRect();
    if (!bar || !panel.current) return;
    panel.current.style.top = `${bar.bottom}px`;
    panel.current.style.maxHeight = `calc(100dvh - ${bar.bottom}px)`;
  }

  return (
    <div className={className}>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        className="whitespace-nowrap rounded-full px-2 py-1.5 text-mist hover:text-lime sm:px-3"
      >
        {label}
        <span aria-hidden="true" className="hidden sm:inline">
          {" "}
          ▾
        </span>
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        onBeforeToggle={place}
        className="fixed inset-auto right-4 m-0 w-64 max-w-[calc(100%-2rem)] overflow-y-auto rounded-b-lg border border-forest-soft/40 bg-forest p-2 text-mist"
      >
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch={false}
                onClick={() => panel.current?.hidePopover()}
                className="block rounded-md px-3 py-2.5 text-base hover:text-lime"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
