import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EditMemberDialog } from "./EditMemberDialog";
import { Member } from "./member-data";
import { useSetMemberStatus, useUpdateMember } from "./use-members";

/** Edit and suspend/reactivate, for administrators. A suspension asks for confirmation first. */
export function MemberActions({ member }: { member: Member }) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const updateMember = useUpdateMember();
  const setStatus = useSetMemberStatus();
  const active = member.status === "active";

  const changeStatus = () => {
    const status = active ? "expired" : "active";
    setStatus.mutate(
      { memberId: member.id, status },
      {
        onSuccess: () => toast.success(active ? `${member.name}'s membership suspended` : `${member.name}'s membership reactivated`),
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        Edit Member
      </Button>
      {active ? (
        <Button variant="destructive" size="sm" disabled={setStatus.isPending} onClick={() => setConfirmOpen(true)}>
          Suspend
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled={setStatus.isPending} onClick={changeStatus}>
          Reactivate
        </Button>
      )}

      <EditMemberDialog
        member={member}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSubmit={async (values) => {
          await updateMember.mutateAsync({ memberId: member.id, values });
          toast.success("Member updated");
        }}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend {member.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Their membership is marked expired: the fingerprint scanner stops admitting them and the front desk is asked to
              confirm any check-in. You can reactivate it at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={changeStatus}>
              Suspend
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
