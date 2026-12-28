"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

interface DeleteToolDialogProps {
  toolId: Id<"tools">;
  toolName: string;
  hasActiveLoan: boolean;
}

export function DeleteToolDialog({
  toolId,
  toolName,
  hasActiveLoan,
}: DeleteToolDialogProps) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const removeTool = useMutation(api.tools.remove);

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      await removeTool({ toolId });
      setOpen(false);
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete this tool. Try again."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            aria-label={`Delete ${toolName}`}
          />
        }
      >
        <Trash2 className="h-4 w-4" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete Tool</DialogTitle>
          <DialogDescription>
            {hasActiveLoan
              ? "This tool has an active loan and cannot be deleted."
              : `Are you sure you want to delete "${toolName}"? Any pending borrow requests will be cancelled.`}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {!hasActiveLoan && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
