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
import { getErrorMessage } from "@/lib/errors";
import { formatRange } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { Check, X, Inbox } from "lucide-react";
import { useState } from "react";

export function IncomingRequests() {
  const { isAuthenticated } = useConvexAuth();
  const requests = useQuery(api.borrowRequests.listIncoming, isAuthenticated ? undefined : "skip");
  const approve = useMutation(api.borrowRequests.approve);
  const decline = useMutation(api.borrowRequests.decline);
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function handleAction(
    requestId: Id<"borrowRequests">,
    action: "approve" | "decline"
  ) {
    setError("");
    setActing(requestId);
    try {
      if (action === "approve") {
        await approve({ requestId });
      } else {
        await decline({ requestId });
      }
    } catch (err) {
      setError(getErrorMessage(err, `Could not ${action} this request. Try again.`));
    } finally {
      setActing(null);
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
        <Inbox className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-3 text-muted-foreground">
          No incoming requests on your tools.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="text-sm font-medium text-destructive">{error}</p>
      )}
      {requests.map((req) => (
        <Card key={req._id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-base">{req.toolName}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  from {req.borrowerName}
                </p>
              </div>
              <RequestStatusBadge status={req.status} />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {formatRange(req.startDate, req.endDate)}
            </p>
            {req.message && (
              <p className="mt-1 text-sm italic text-muted-foreground">
                &ldquo;{req.message}&rdquo;
              </p>
            )}
            {req.status === "pending" && (
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleAction(req._id, "approve")}
                  disabled={acting !== null}
                >
                  <Check className="mr-1 h-4 w-4" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction(req._id, "decline")}
                  disabled={acting !== null}
                >
                  <X className="mr-1 h-4 w-4" />
                  Decline
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
