"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { IncomingRequests } from "@/components/dashboard/IncomingRequests";
import { MyRequests } from "@/components/dashboard/MyRequests";
import { ActiveLoans } from "@/components/dashboard/ActiveLoans";
import { Wrench, Inbox, ClipboardList, Handshake } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

function DashboardContent() {
  const searchParams = useSearchParams();
  const currentUser = useQuery(api.users.currentUser);
  const counts = useQuery(api.loans.dashboardCounts);

  const defaultTab = searchParams.get("tab") ?? "incoming";

  if (currentUser === undefined || counts === undefined) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (currentUser === null) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        User not found — sync may be pending.
      </div>
    );
  }

  const stats = [
    {
      label: "My Listings",
      value: counts.myToolsCount,
      icon: Wrench,
      href: "/my-tools",
    },
    {
      label: "Pending Requests",
      value: counts.pendingIncomingCount,
      icon: Inbox,
      href: "/dashboard?tab=incoming",
    },
    {
      label: "Borrowed",
      value: counts.activeBorrowedCount,
      icon: ClipboardList,
      href: "/dashboard?tab=my-requests",
    },
    {
      label: "Lent Out",
      value: counts.activeLentCount,
      icon: Handshake,
      href: "/dashboard?tab=loans",
    },
  ];

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome back, {currentUser.name?.split(" ")[0] ?? "there"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Here&apos;s your activity at a glance
        </p>
        {currentUser.role === "admin" && (
          <Badge variant="default" className="mt-2">
            Admin
          </Badge>
        )}
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="transition-colors hover:bg-secondary/50">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="incoming">
            Incoming Requests
            {counts.pendingIncomingCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {counts.pendingIncomingCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="my-requests">My Requests</TabsTrigger>
          <TabsTrigger value="loans">Active Loans</TabsTrigger>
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Suspense>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
