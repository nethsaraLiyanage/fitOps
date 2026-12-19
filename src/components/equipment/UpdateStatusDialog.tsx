import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Equipment, EquipmentStatus } from "./equipment-data";
import { DialogError } from "@/components/shared/DialogError";
import { useDialogSubmit } from "@/components/shared/useDialogSubmit";

const STATUS_OPTIONS: { value: EquipmentStatus; label: string }[] = [
  { value: "working", label: "Working" },
  { value: "maintenance", label: "Under maintenance" },
  { value: "broken", label: "Broken" },
];

interface UpdateStatusDialogProps {
  equipment: Equipment | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (status: EquipmentStatus) => Promise<unknown>;
}

export function UpdateStatusDialog({ equipment, onOpenChange, onSubmit }: UpdateStatusDialogProps) {
  const [status, setStatus] = useState<EquipmentStatus>("working");
  const { submit, error, pending } = useDialogSubmit(onSubmit, onOpenChange, !!equipment);

  useEffect(() => {
    if (equipment) setStatus(equipment.status);
  }, [equipment]);

  return (
    <Dialog open={!!equipment} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Update Status</DialogTitle>
          <DialogDescription>{equipment?.name}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="equipment-status">Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as EquipmentStatus)}>
            <SelectTrigger id="equipment-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <DialogError message={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={pending} onClick={() => submit(status)}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
