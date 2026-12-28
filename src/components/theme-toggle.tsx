"use client";

import { Moon, Sun } from "lucide-react";

/** Switches between light and dark and remembers the choice on this device. */
export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* private mode: the choice just won't be remembered */
    }
  };
  return (
    <button
      onClick={toggle}
      aria-label="Switch between light and dark mode"
      title="Switch between light and dark mode"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-thead"
    >
      <Moon size={18} strokeWidth={1.8} aria-hidden="true" className="dark:hidden" />
      <Sun
        size={18}
        strokeWidth={1.8}
        aria-hidden="true"
        className="hidden dark:block"
      />
    </button>
  );
}
