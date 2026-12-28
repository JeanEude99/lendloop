"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { CATEGORIES } from "@/lib/categories";

export function CategoryBoard() {
  const tools = useQuery(api.tools.listPublic, {});

  return (
    <div className="pegboard rounded-2xl bg-board p-5 text-board-foreground sm:p-7">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        {CATEGORIES.map(({ value, label }) => {
          const count = tools?.filter((t) => t.category === value).length;
          return (
            <li key={value}>
              <Link
                href={`/?category=${value}#browse`}
                className="group relative flex flex-col items-center rounded-lg bg-card px-3 pb-4 pt-7 text-center text-card-foreground shadow-md transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none"
              >
                <span
                  aria-hidden
                  className="absolute -top-2 h-5 w-2.5 rounded-full bg-accent shadow-sm"
                />
                <ToolIcon category={value} className="size-10 text-primary" />
                <span className="mt-3 text-sm font-semibold">{label}</span>
                <span className="mt-0.5 text-xs text-muted-foreground">
                  {count === undefined
                    ? "Checking…"
                    : count === 0
                      ? "None right now"
                      : `${count} available`}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
