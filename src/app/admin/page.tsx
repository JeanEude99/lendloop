"use client";

import { useQuery, useMutation, useConvexAuth } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RequestStatusBadge } from "@/components/dashboard/RequestStatusBadge";
import { formatRange } from "@/lib/dates";
import { getCategoryLabel } from "@/lib/categories";
import {
  Wrench,
  Users,
  Handshake,
  Inbox,
  ShieldAlert,
  Shield,
  Ban,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

function StatsCards() {
  const { isAuthenticated } = useConvexAuth();
  const stats = useQuery(api.admin.stats, isAuthenticated ? undefined : "skip");

  if (stats === undefined) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  const cards = [
    { label: "Total Tools", value: stats.totalTools, icon: Wrench },
    { label: "Active Loans", value: stats.totalActiveLoans, icon: Handshake },
    { label: "Pending Requests", value: stats.totalPendingRequests, icon: Inbox },
    { label: "Total Users", value: stats.totalUsers, icon: Users },
    { label: "Suspended", value: stats.totalSuspendedUsers, icon: ShieldAlert },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.label}
            </CardTitle>
            <card.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{card.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function UsersTab() {
  const { isAuthenticated } = useConvexAuth();
  const users = useQuery(api.admin.listAllUsers, isAuthenticated ? undefined : "skip");
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const suspend = useMutation(api.admin.suspendUser);
  const [acting, setActing] = useState<string | null>(null);

  if (users === undefined) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user._id}>
              <TableCell className="font-medium">
                {user.name}
                {user.isTrustedLender && (
                  <Badge variant="default" className="ml-2 text-xs">
                    Trusted
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {user.email}
              </TableCell>
              <TableCell>
                <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                  {user.role}
                </Badge>
              </TableCell>
              <TableCell>
                {user.isSuspended ? (
                  <Badge variant="destructive">Suspended</Badge>
                ) : (
                  <Badge variant="outline">Active</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {user.role !== "admin" && (
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={acting !== null}
                      onClick={async () => {
                        setActing(user._id);
                        await setTrusted({
                          userId: user._id,
                          trusted: !user.isTrustedLender,
                        });
                        setActing(null);
                      }}
                    >
                      <Shield className="h-4 w-4" />
                      {user.isTrustedLender ? "Untrust" : "Trust"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={acting !== null}
                      onClick={async () => {
                        setActing(user._id);
                        await suspend({
                          userId: user._id,
                          suspended: !user.isSuspended,
                        });
                        setActing(null);
                      }}
                    >
                      <Ban className="h-4 w-4" />
                      {user.isSuspended ? "Unsuspend" : "Suspend"}
                    </Button>
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ToolsTab() {
  const { isAuthenticated } = useConvexAuth();
  const tools = useQuery(api.admin.listAllTools, isAuthenticated ? undefined : "skip");
  const adminRemove = useMutation(api.tools.adminRemove);
  const [removing, setRemoving] = useState<string | null>(null);

  if (tools === undefined) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tool</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tools.map((tool) => (
            <TableRow key={tool._id}>
              <TableCell className="font-medium">{tool.name}</TableCell>
              <TableCell className="text-muted-foreground">
                {tool.ownerName}
              </TableCell>
              <TableCell>{getCategoryLabel(tool.category)}</TableCell>
              <TableCell>
                {tool.isSuspended ? (
                  <Badge variant="destructive">Suspended</Badge>
                ) : tool.isAvailable ? (
                  <Badge variant="outline">Available</Badge>
                ) : (
                  <Badge variant="secondary">Lent Out</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  disabled={removing !== null}
                  onClick={async () => {
                    const msg = tool.hasActiveLoan
                      ? `"${tool.name}" has an active loan. Force-remove will close the loan. Continue?`
                      : `Remove "${tool.name}"?`;
                    if (!confirm(msg)) return;
                    setRemoving(tool._id);
                    try {
                      await adminRemove({ toolId: tool._id });
                    } catch {}
                    setRemoving(null);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

type LoanFilter = "all" | "active" | "returned" | "overdue";

function LoansTab() {
  const [filter, setFilter] = useState<LoanFilter>("all");
  const loans = useQuery(
    api.admin.listAllLoans,
    filter !== "all" ? { statusFilter: filter } : {}
  );

  if (loans === undefined) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Filter:</span>
        <Select value={filter} onValueChange={(v) => setFilter(v ?? "all")}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tool</TableHead>
              <TableHead>Lender</TableHead>
              <TableHead>Borrower</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No loans found.
                </TableCell>
              </TableRow>
            ) : (
              loans.map((loan) => (
                <TableRow key={loan._id}>
                  <TableCell className="font-medium">{loan.toolName}</TableCell>
                  <TableCell>{loan.lenderName}</TableCell>
                  <TableCell>{loan.borrowerName}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatRange(loan.startDate, loan.endDate)}
                  </TableCell>
                  <TableCell>
                    <RequestStatusBadge status={loan.status} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const currentUser = useQuery(api.users.currentUser);
  const router = useRouter();

  useEffect(() => {
    if (currentUser !== undefined && currentUser?.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [currentUser, router]);

  if (currentUser === undefined) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (currentUser?.role !== "admin") {
    return null;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Admin Panel</h1>
        <p className="mt-1 text-muted-foreground">
          Platform moderation and monitoring
        </p>
      </div>

      <div className="mb-8">
        <StatsCards />
      </div>

      <Tabs defaultValue="users">
        <TabsList className="mb-4">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="tools">All Tools</TabsTrigger>
          <TabsTrigger value="loans">All Loans</TabsTrigger>
        </TabsList>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="tools">
          <ToolsTab />
        </TabsContent>
        <TabsContent value="loans">
          <LoansTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
