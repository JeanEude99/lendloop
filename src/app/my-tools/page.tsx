"use client";

import { useQuery, useConvexAuth } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolGrid } from "@/components/tools/ToolGrid";
import { ToolFormDialog } from "@/components/tools/ToolFormDialog";
import { DeleteToolDialog } from "@/components/tools/DeleteToolDialog";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";

export default function MyToolsPage() {
  const { isAuthenticated } = useConvexAuth();
  const tools = useQuery(api.tools.listMine, isAuthenticated ? undefined : "skip");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Tools</h1>
          <p className="mt-1 text-muted-foreground">
            Manage your tool listings
          </p>
        </div>
        <ToolFormDialog mode="create" />
      </div>

      <ToolGrid
        isLoading={tools === undefined}
        isEmpty={tools !== undefined && tools.length === 0}
        emptyMessage="You haven't listed any tools yet."
        emptyAction={<ToolFormDialog mode="create" />}
      >
        {tools?.map((tool) => (
          <ToolCard
            key={tool._id}
            variant="full"
            name={tool.name}
            category={tool.category}
            condition={tool.condition}
            description={tool.description}
            isAvailable={tool.isAvailable}
            dueBack={tool.activeLoan?.endDate}
            isOwn
            actions={
              <div className="flex w-full items-center justify-between">
                <div className="flex gap-1">
                  <ToolFormDialog
                    mode="edit"
                    tool={tool}
                    trigger={
                      <Button variant="ghost" size="sm" aria-label={`Edit ${tool.name}`}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    }
                  />
                  <DeleteToolDialog
                    toolId={tool._id}
                    toolName={tool.name}
                    hasActiveLoan={tool.activeLoan !== null}
                  />
                </div>
                {tool.pendingRequestCount > 0 && (
                  <span className="text-sm font-medium text-primary">
                    {tool.pendingRequestCount} pending request
                    {tool.pendingRequestCount > 1 ? "s" : ""}
                  </span>
                )}
                {tool.activeLoan && (
                  <span className="text-sm text-foreground">
                    With {tool.activeLoan.borrowerName}
                  </span>
                )}
              </div>
            }
          />
        ))}
      </ToolGrid>
    </div>
  );
}
