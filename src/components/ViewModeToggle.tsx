"use client";

import { LayoutGrid, List } from "lucide-react";
import { useViewMode } from "@/hooks/useViewMode";
import { cn } from "@/lib/utils";
import type { ViewMode } from "@/lib/view-mode";
import { useT } from "@/i18n/LocaleProvider";

const OPTIONS: {
  mode: ViewMode;
  icon: typeof LayoutGrid;
}[] = [
  { mode: "card", icon: LayoutGrid },
  { mode: "list", icon: List },
];

interface ViewModeToggleProps {
  className?: string;
}

/**
 * Switches every listing on the page between posters and rows. The choice is
 * remembered, so it also decides how the next page renders.
 */
export function ViewModeToggle({ className }: ViewModeToggleProps) {
  const { viewMode, setViewMode } = useViewMode();
  const t = useT();

  return (
    <div
      role="group"
      aria-label={t("Layout", "Rozložení")}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full bg-white/[0.05] p-1 ring-1 ring-inset ring-line",
        className,
      )}
    >
      {OPTIONS.map(({ mode, icon: Icon }) => {
        const isActive = mode === viewMode;
        const label =
          mode === "card" ? t("Cards", "Karty") : t("List", "Seznam");
        const title =
          mode === "card"
            ? t("Cards view", "Zobrazit jako karty")
            : t("List view", "Zobrazit jako seznam");

        return (
          <button
            key={mode}
            type="button"
            onClick={() => setViewMode(mode)}
            aria-pressed={isActive}
            title={title}
            className={cn(
              "flex h-9 w-10 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-[background-color,color,box-shadow] duration-200 sm:w-auto sm:px-3.5",
              isActive
                ? "bg-surface-3 text-fg shadow-[0_1px_2px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.06)]"
                : "text-fg-muted hover:text-fg",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
