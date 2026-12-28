"use client";

import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import { Handshake, RotateCcw } from "lucide-react";
import { useState } from "react";
import { LoanCard } from "./LoanCard";

export function ActiveLoans() {
  const { isAuthenticated } = useConvexAuth();
  const loans = useQuery(api.loans.listMyActiveLoans, isAuthenticated ? undefined : "skip");
  const markReturned = useMutation(api.loans.markReturned);
  const [returning, setReturning] = useState<Id<"loans"> | null>(null);
  const [error, setError] = useState("");

  async function handleReturn(loanId: Id<"loans">) {
    setError("");
    setReturning(loanId);
    try {
      await markReturned({ loanId });
    } catch (err) {
      setError(getErrorMessage(err, "Could not mark this loan as returned. Try again."));
    } finally {
      setReturning(null);
    }
  }

  if (loans === undefined) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (loans.asLender.length === 0 && loans.asBorrower.length === 0) {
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
    <div className="space-y-8">
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {loans.asLender.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-semibold">Tools you lent</h3>
          {loans.asLender.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              counterpart={`With ${loan.borrowerName}`}
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleReturn(loan._id)}
                  disabled={returning !== null}
                >
                  <RotateCcw className="h-4 w-4" />
                  Mark as returned
                </Button>
              }
            />
          ))}
        </section>
      )}
      {loans.asBorrower.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-semibold">Tools you borrowed</h3>
          {loans.asBorrower.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              counterpart={`From ${loan.lenderName}`}
            />
          ))}
        </section>
      )}
    </div>
  );
}
