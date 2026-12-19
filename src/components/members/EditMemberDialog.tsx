import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { memberSchema } from "./AddMemberDialog";
import { Member } from "./member-data";

/** Mirrors the server's updateMemberSchema: status has its own action and the billing cycle is fixed. */
const editMemberSchema = memberSchema.pick({ name: true, nic: true, email: true, phone: true, plan: true });

export type EditMemberValues = z.infer<typeof editMemberSchema>;

const TEXT_FIELDS = [
  { name: "name", label: "Full Name", type: "text", mono: false },
  { name: "nic", label: "NIC", type: "text", mono: true },
  { name: "email", label: "Email", type: "email", mono: false },
  { name: "phone", label: "Phone", type: "text", mono: false },
] as const;

interface EditMemberDialogProps {
  member: Member;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rejects with the server's message on failure; the dialog stays open so nothing typed is lost. */
  onSubmit: (values: EditMemberValues) => Promise<unknown>;
}

export function EditMemberDialog({ member, open, onOpenChange, onSubmit }: EditMemberDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<EditMemberValues>({ resolver: zodResolver(editMemberSchema) });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    form.reset({ name: member.name, nic: member.nic, email: member.email, phone: member.phone, plan: member.plan as EditMemberValues["plan"] });
  }, [open, member, form]);

  const submit = async (values: EditMemberValues) => {
    setServerError(null);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not save the member.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-foreground">Edit Member</DialogTitle>
          <DialogDescription>
            {member.membershipId} · billed {member.paymentMethod.toLowerCase()}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TEXT_FIELDS.map((f) => (
                <FormField
                  key={f.name}
                  control={form.control}
                  name={f.name}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{f.label}</FormLabel>
                      <FormControl>
                        <Input type={f.type} {...field} className={`bg-secondary border-border h-10 ${f.mono ? "font-mono" : ""}`} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
              <FormField
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plan</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-secondary border-border h-10">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-card border-border">
                        <SelectItem value="Basic">Basic</SelectItem>
                        <SelectItem value="Premium">Premium</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {serverError && (
              <p role="alert" className="text-sm text-destructive">
                {serverError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
