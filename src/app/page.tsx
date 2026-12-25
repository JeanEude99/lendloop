"use client";

import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ToolCard } from "@/components/tools/ToolCard";
import { ToolGrid } from "@/components/tools/ToolGrid";
import { CategoryFilter } from "@/components/tools/CategoryFilter";
import { Wrench, ArrowRight, Users, Shield } from "lucide-react";
import { Suspense } from "react";

function ToolBrowseSection() {
  const searchParams = useSearchParams();
  const category = searchParams.get("category") as any;
  const tools = useQuery(api.tools.listPublic, category ? { category } : {});

  return (
    <>
      <CategoryFilter />
      <ToolGrid
        isLoading={tools === undefined}
        isEmpty={tools !== undefined && tools.length === 0}
        emptyMessage="No tools listed yet. Be the first!"
      >
        {tools?.map((tool) => (
          <ToolCard
            key={tool._id}
            variant="public"
            name={tool.name}
            category={tool.category}
          />
        ))}
      </ToolGrid>
    </>
  );
}

export default function Home() {
  const { isSignedIn } = useAuth();

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
            <Wrench className="h-4 w-4" />
            Community Tool Sharing
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Borrow what you need.
            <br />
            <span className="text-primary">Lend what you don&apos;t.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            LendLoop connects neighbors to share drills, saws, garden
            equipment and more. Save money, reduce waste, build community.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            {isSignedIn ? (
              <Link href="/dashboard">
                <Button size="lg" className="gap-2">
                  Go to Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Link href="/sign-up">
                <Button size="lg" className="gap-2">
                  Sign in to lend or borrow{" "}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            )}
            <a href="#browse">
              <Button variant="outline" size="lg">
                Browse Tools
              </Button>
            </a>
          </div>
        </div>
      </section>

      <section className="border-t bg-secondary/30 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-3">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Wrench className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold">List Your Tools</h3>
            <p className="text-sm text-muted-foreground">
              Add tools you&apos;re willing to share. Set availability and
              condition.
            </p>
          </div>
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold">Request &amp; Borrow</h3>
            <p className="text-sm text-muted-foreground">
              Find the tool you need, pick dates, and send a request to the
              owner.
            </p>
          </div>
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-lg font-semibold">Safe &amp; Managed</h3>
            <p className="text-sm text-muted-foreground">
              Track loans, get reminders, and manage everything from your
              dashboard.
            </p>
          </div>
        </div>
      </section>

      <section id="browse" className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <h2 className="text-2xl font-bold tracking-tight">
            Available Tools
          </h2>
          <Suspense>
            <ToolBrowseSection />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
