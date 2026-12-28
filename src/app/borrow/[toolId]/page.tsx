"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCategoryLabel, getConditionLabel } from "@/lib/categories";
import { getErrorMessage } from "@/lib/errors";
import { ArrowLeft, CalendarDays, Loader2 } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";

function BorrowSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-48 rounded bg-muted" />
        <div className="h-64 rounded-xl bg-muted" />
      </div>
    </div>
  );
}

export default function BorrowPage() {
  return (
    <Suspense fallback={<BorrowSkeleton />}>
      <BorrowForm />
    </Suspense>
  );
}

function BorrowForm() {
  const params = useParams();
  const router = useRouter();
  const toolId = params.toolId as Id<"tools">;

  const { isAuthenticated } = useConvexAuth();
  const tool = useQuery(
    api.tools.getById,
    isAuthenticated ? { toolId } : "skip"
  );
  const createRequest = useMutation(api.borrowRequests.create);

  const today = new Date().toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (tool === undefined) {
    return <BorrowSkeleton />;
  }

  if (tool === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Tool not found</h1>
        <Link href="/browse">
          <Button variant="outline" className="mt-4">
            Back to Browse
          </Button>
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!startDate || !endDate) {
      setError("Please select both start and end dates");
      return;
    }
    if (endDate <= startDate) {
      setError("End date must be after start date");
      return;
    }
    if (startDate < today) {
      setError("Start date must be today or later");
      return;
    }

    setSubmitting(true);
    try {
      await createRequest({
        toolId,
        startDate,
        endDate,
        message: message.trim() || undefined,
      });
      router.push("/dashboard?tab=my-requests");
    } catch (err) {
      setError(getErrorMessage(err, "Could not send your request. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link
        href="/browse"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Browse
      </Link>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-xl">{tool.name}</CardTitle>
              {tool.ownerName && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Owned by {tool.ownerName}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Badge variant="secondary">
                {getCategoryLabel(tool.category)}
              </Badge>
              <Badge variant="outline">
                {getConditionLabel(tool.condition)}
              </Badge>
            </div>
          </div>
        </CardHeader>
        {tool.description && (
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {tool.description}
            </p>
          </CardContent>
        )}
      </Card>

      {!tool.isAvailable ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              This tool is currently unavailable for borrowing.
            </p>
            <Link href="/browse">
              <Button variant="outline" className="mt-4">
                Browse Other Tools
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarDays className="h-5 w-5" />
              Request to Borrow
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    min={today}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    min={startDate || today}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">
                  Message to owner{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="message"
                  placeholder="Tell the owner what you need the tool for..."
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                />
                <p className="text-xs text-muted-foreground text-right">
                  {message.length}/500
                </p>
              </div>

              {error && (
                <p className="text-sm font-medium text-destructive">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={submitting}
              >
                {submitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {/* Page translators replace bare text nodes, which would make
                    React crash when it inserts the spinner before one */}
                <span>Submit Borrow Request</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
