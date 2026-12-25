"use client";

import { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Wrench } from "lucide-react";

interface ToolGridProps {
  children: ReactNode;
  isLoading: boolean;
  isEmpty: boolean;
  emptyMessage?: string;
  emptyAction?: ReactNode;
}

function ToolCardSkeleton() {
  return (
    <div className="rounded-xl border p-4">
      <div className="flex items-start justify-between">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-8 rounded-md" />
      </div>
      <Skeleton className="mt-3 h-5 w-20" />
      <Skeleton className="mt-2 h-4 w-full" />
    </div>
  );
}

export function ToolGrid({
  children,
  isLoading,
  isEmpty,
  emptyMessage = "No tools found.",
  emptyAction,
}: ToolGridProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <ToolCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Wrench className="h-7 w-7 text-muted-foreground" />
        </div>
        <p className="text-muted-foreground">{emptyMessage}</p>
        {emptyAction && <div className="mt-4">{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  );
}
