import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ClassSession } from "./class-data";

const completeSchema = z.object({
  attended: z.coerce.number().int("Whole number").min(0, "Cannot be negative").max(500, "Too large"),
  rounds: z.coerce.number().int("Whole number").min(0, "Cannot be negative").max(100, "Too large"),
});

export type CompleteSessionValues = { attended: number; rounds: number };

interface CompleteSessionDialogProps {
  session: ClassSession | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: CompleteSessionValues) => void;
  pending: boolean;
}

/** Asks for the real head count; completing a session used to fill in 80% of capacity on its own. */
export function CompleteSessionDialog({ session, onOpenChange, onSubmit, pending }: CompleteSessionDialogProps) {
  const form = useForm<CompleteSessionValues>({ resolver: zodResolver(completeSchema), defaultValues: { attended: 0, rounds: 0 } });

  useEffect(() => {
    if (session) form.reset({ attended: 0, rounds: 0 });
  }, [session, form]);

  return (
    <Dialog open={!!session} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-foreground">Complete session</DialogTitle>
          <DialogDescription>
            {session?.title} · {session?.date}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="attended"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Attended (of {session?.capacity})</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} className="bg-secondary border-border" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rounds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rounds</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} className="bg-secondary border-border" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Mark complete"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
