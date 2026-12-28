"use client";

import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Id } from "../../../convex/_generated/dataModel";
import { formatRange } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { ClipboardList } from "lucide-react";
import { useState } from "react";

export function MyRequests() {
  const { isAuthenticated } = useConvexAuth();
  const requests = useQuery(api.borrowRequests.listMyRequests, isAuthenticated ? undefined : "skip");
  const cancel = useMutation(api.borrowRequests.cancel);
  const [cancelling, setCancelling] = useState<string | null>(null);

  async function handleCancel(requestId: Id<"borrowRequests">) {
    setCancelling(requestId);
    try {
      await cancel({ requestId });
    } catch {
      // silently fail — real-time update will reflect
    } finally {
      setCancelling(null);
    }
  }

  if (requests === undefined) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <ClipboardList className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-3 text-muted-foreground">
          You haven&apos;t made any borrow requests yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {requests.map((req) => {
        const displayStatus = req.loanStatus ?? req.status;
        return (
          <Card key={req._id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-base">
                    {req.toolName}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    from {req.lenderName}
                  </p>
                </div>
                <RequestStatusBadge status={displayStatus} />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {formatRange(req.startDate, req.endDate)}
              </p>
              {req.status === "pending" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => handleCancel(req._id)}
                  disabled={cancelling !== null}
                >
                  Cancel Request
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
