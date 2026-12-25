"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useSearchParams } from "next/navigation";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolGrid } from "@/components/tools/ToolGrid";
import { CategoryFilter } from "@/components/tools/CategoryFilter";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Suspense } from "react";

function BrowseContent() {
  const searchParams = useSearchParams();
  const category = searchParams.get("category") as any;
  const tools = useQuery(api.tools.listAll, category ? { category } : {});
  const currentUser = useQuery(api.users.currentUser);

  return (
    <>
      <CategoryFilter />
      <ToolGrid
        isLoading={tools === undefined}
        isEmpty={tools !== undefined && tools.length === 0}
        emptyMessage="No tools available right now."
      >
        {tools?.map((tool) => {
          const isOwn = currentUser?._id === tool.ownerId;
          return (
            <ToolCard
              key={tool._id}
              variant="full"
              name={tool.name}
              category={tool.category}
              condition={tool.condition}
              description={tool.description}
              ownerName={tool.ownerName}
              isTrustedLender={tool.isTrustedLender}
              isAvailable={tool.isAvailable}
              isOwn={isOwn}
              actions={
                !isOwn && tool.isAvailable ? (
                  <Link href={`/borrow/${tool._id}`} className="w-full">
                    <Button size="sm" className="w-full">
                      Request to Borrow
                    </Button>
                  </Link>
                ) : isOwn ? (
                  <span className="text-xs text-muted-foreground">
                    Your tool
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Currently unavailable
                  </span>
                )
              }
            />
          );
        })}
      </ToolGrid>
    </>
  );
}

export default function BrowsePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Browse Tools</h1>
        <p className="mt-1 text-muted-foreground">
          Find tools available in your neighborhood
        </p>
      </div>
      <div className="space-y-6">
        <Suspense>
          <BrowseContent />
        </Suspense>
      </div>
    </div>
  );
}
