"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Handshake, RotateCcw } from "lucide-react";
import { useState } from "react";
import { AutomationTimeline } from "./AutomationTimeline";

export function ActiveLoans() {
  const loans = useQuery(api.loans.listMyActiveLoans);
  const markReturned = useMutation(api.loans.markReturned);
  const [returning, setReturning] = useState<string | null>(null);

  async function handleReturn(loanId: any) {
    setReturning(loanId);
    try {
      await markReturned({ loanId });
    } catch {
      // silently fail
    } finally {
      setReturning(null);
    }
  }

  if (loans === undefined) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  const all = [...loans.asLender, ...loans.asBorrower];

  if (all.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Handshake className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-3 text-muted-foreground">
          No active loans right now.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {loans.asLender.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Tools You Lent Out
          </h3>
          {loans.asLender.map((loan) => (
            <Card key={loan._id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">
                      {loan.toolName}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Borrowed by {loan.borrowerName}
                    </p>
                  </div>
                  <Badge variant="default">Lent</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {loan.startDate} → {loan.endDate}
                </p>
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() => handleReturn(loan._id)}
                  disabled={returning !== null}
                >
                  <RotateCcw className="mr-1 h-4 w-4" />
                  Mark as Returned
                </Button>
                <AutomationTimeline referenceId={loan._id} />
              </CardContent>
            </Card>
          ))}
        </>
      )}

      {loans.asBorrower.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Tools You Borrowed
          </h3>
          {loans.asBorrower.map((loan) => (
            <Card key={loan._id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">
                      {loan.toolName}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      From {loan.lenderName}
                    </p>
                  </div>
                  <Badge variant="secondary">Borrowed</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {loan.startDate} → {loan.endDate}
                </p>
                <AutomationTimeline referenceId={loan._id} />
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
