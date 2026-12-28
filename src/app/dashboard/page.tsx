"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { IncomingRequests } from "@/components/dashboard/IncomingRequests";
import { MyRequests } from "@/components/dashboard/MyRequests";
import { ActiveLoans } from "@/components/dashboard/ActiveLoans";
import Link from "next/link";
import { Suspense } from "react";

const TABS = ["incoming", "my-requests", "loans"];

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentUser = useQuery(api.users.currentUser);
  const counts = useQuery(api.loans.dashboardCounts, currentUser ? undefined : "skip");

  const requestedTab = searchParams.get("tab");
  const tab = requestedTab && TABS.includes(requestedTab) ? requestedTab : "incoming";

  if (currentUser === null) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        We&apos;re still setting up your account. This page updates by itself.
      </div>
    );
  }

  if (currentUser === undefined || counts === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const stats = [
    { label: "Waiting for your answer", value: counts.pendingIncomingCount, href: "/dashboard?tab=incoming" },
    { label: "Tools you lent", value: counts.activeLentCount, href: "/dashboard?tab=loans" },
    { label: "Tools you borrowed", value: counts.activeBorrowedCount, href: "/dashboard?tab=loans" },
    { label: "Your listings", value: counts.myToolsCount, href: "/my-tools" },
  ];

  const pending = counts.pendingIncomingCount;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Hi, {currentUser.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {pending > 0
              ? `${pending} neighbour${pending === 1 ? " is" : "s are"} waiting for your answer.`
              : "Nobody is waiting on you right now."}
          </p>
        </div>
        <Link href="/browse" className={buttonVariants()}>
          Find a tool
        </Link>
      </div>

      <div className="mb-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            scroll={false}
            className="flex flex-col-reverse justify-end bg-card p-5 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="mt-1 text-sm text-muted-foreground">
              {stat.label}
            </span>
            <span className="font-heading text-3xl font-bold tabular-nums">
              {stat.value}
            </span>
          </Link>
        ))}
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          router.replace(`/dashboard?tab=${value}`, { scroll: false })
        }
      >
        <TabsList className="mb-4">
          <TabsTrigger value="incoming" className="px-3">
            Incoming requests
          </TabsTrigger>
          <TabsTrigger value="my-requests" className="px-3">
            My requests
          </TabsTrigger>
          <TabsTrigger value="loans" className="px-3">
            Loans
          </TabsTrigger>
        </TabsList>
        <TabsContent value="incoming">
          <IncomingRequests />
        </TabsContent>
        <TabsContent value="my-requests">
          <MyRequests />
        </TabsContent>
        <TabsContent value="loans">
          <ActiveLoans />
        </TabsContent>
      </Tabs>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Suspense>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
