import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { DataTable, Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableSearch } from "@/components/shared/TableSearch";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AddEquipmentDialog, EquipmentFormValues } from "@/components/equipment/AddEquipmentDialog";
import { UpdateStatusDialog } from "@/components/equipment/UpdateStatusDialog";
import { AssignTechnicianDialog, AssignTechnicianValues } from "@/components/equipment/AssignTechnicianDialog";
import { useAddEquipment, useAddMaintenanceLog, useEquipmentQuery, useUpdateEquipmentStatus } from "@/components/equipment/use-equipment";
import { Equipment as EquipmentType, EquipmentStatus } from "@/components/equipment/equipment-data";
import { toast } from "sonner";
import { QueryErrorBanner } from "@/components/shared/QueryErrorBanner";
import { useSearchParams } from "react-router-dom";

const columns: Column<EquipmentType>[] = [
  { key: "name", label: "Equipment", sortable: true, render: (row) => <span className="font-medium text-foreground">{row.name}</span> },
  { key: "category", label: "Category", sortable: true },
  { key: "condition", label: "Condition", sortable: true },
  { key: "lastMaintenance", label: "Last Maintenance", sortable: true, render: (row) => row.lastMaintenance ?? "Never" },
  { key: "status", label: "Status", sortable: true, render: (row) => <StatusBadge status={row.status} /> },
];

const Equipment = () => {
  const equipmentQuery = useEquipmentQuery();
  const { data: equipment = [] } = equipmentQuery;
  const addEquipment = useAddEquipment();
  const updateStatus = useUpdateEquipmentStatus();
  const addMaintenanceLog = useAddMaintenanceLog();

  // The header search links here with ?id= to open an item directly.
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedIdState] = useState<string | null>(searchParams.get("id"));
  const setSelectedId = (id: string | null) => {
    setSelectedIdState(id);
    if (!id && searchParams.has("id")) setSearchParams({}, { replace: true });
  };
  useEffect(() => {
    const requested = searchParams.get("id");
    if (requested) setSelectedIdState(requested);
  }, [searchParams]);
  const [addOpen, setAddOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<EquipmentType | null>(null);
  const [technicianTarget, setTechnicianTarget] = useState<EquipmentType | null>(null);

  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const filtered = term ? equipment.filter((e) => [e.name, e.category, e.condition].some((f) => f?.toLowerCase().includes(term))) : equipment;

  // Looked up rather than stored so status/maintenance edits show up in the open profile.
  const selected = equipment.find((e) => e.id === selectedId) ?? null;

  // Each handler resolves once the save succeeded; a rejection keeps its dialog open with the message.
  const handleAdd = async (values: EquipmentFormValues) => {
    const created = await addEquipment.mutateAsync(values);
    toast.success("Equipment added", { description: created.name });
  };

  const handleUpdateStatus = async (status: EquipmentStatus) => {
    if (!statusTarget) return;
    await updateStatus.mutateAsync({ id: statusTarget.id, status });
    toast.success("Status updated", { description: `${statusTarget.name} is now ${status}` });
  };

  const handleAssignTechnician = async (values: AssignTechnicianValues) => {
    if (!technicianTarget) return;
    await addMaintenanceLog.mutateAsync({ id: technicianTarget.id, ...values });
    toast.success("Technician assigned", { description: `${values.technician} · ${technicianTarget.name}` });
  };

  return (
    <>
      <PageHeader
        title="Equipment"
        description={`${equipment.length} items tracked`}
        action={{ label: "Add Equipment", icon: Plus, onClick: () => setAddOpen(true) }}
      />
      <QueryErrorBanner queries={[equipmentQuery]} />

      <Dialog open={!!selected} onOpenChange={() => setSelectedId(null)}>
        <div className="mb-4">
          <TableSearch value={search} onChange={setSearch} placeholder="Search equipment by name or category…" />
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          loading={equipmentQuery.isPending}
          emptyMessage={equipment.length ? "No equipment matches your search." : "No equipment yet."}
          onRowClick={(row) => setSelectedId(row.id)}
          rowLabel={(row) => `Open ${row.name}`}
        />
        <DialogContent className="bg-card border-border max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground">{selected?.name}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3">
                <div className="glass-card p-3">
                  <p className="text-xs text-muted-foreground">Category</p>
                  <p className="text-sm font-medium text-foreground">{selected.category}</p>
                </div>
                <div className="glass-card p-3">
                  <p className="text-xs text-muted-foreground">Condition</p>
                  <p className="text-sm font-medium text-foreground">{selected.condition}</p>
                </div>
                <div className="glass-card p-3">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <StatusBadge status={selected.status} />
                </div>
                <div className="glass-card p-3">
                  <p className="text-xs text-muted-foreground">Last Maintenance</p>
                  <p className="text-sm font-medium text-foreground">{selected.lastMaintenance ?? "Never"}</p>
                </div>
                {selected.technician && (
                  <div className="glass-card p-3 col-span-2">
                    <p className="text-xs text-muted-foreground">Assigned Technician</p>
                    <p className="text-sm font-medium text-foreground">{selected.technician}</p>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Maintenance History</h4>
                {selected.maintenanceLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No maintenance logged yet.</p>
                ) : (
                  <div className="space-y-3">
                    {[...selected.maintenanceLogs].reverse().map((entry, i) => (
                      <div key={i} className="flex gap-3 relative">
                        <div className="flex flex-col items-center">
                          <div className="h-2 w-2 rounded-full bg-primary mt-2" />
                          {i < selected.maintenanceLogs.length - 1 && <div className="w-px flex-1 bg-border" />}
                        </div>
                        <div className="pb-3">
                          <p className="text-sm text-foreground">{entry.action}</p>
                          <p className="text-xs text-muted-foreground">{entry.date} · {entry.technician}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setStatusTarget(selected)}>Update Status</Button>
                <Button variant="outline" size="sm" onClick={() => setTechnicianTarget(selected)}>Assign Technician</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AddEquipmentDialog open={addOpen} onOpenChange={setAddOpen} onSubmit={handleAdd} />
      <UpdateStatusDialog equipment={statusTarget} onOpenChange={(open) => !open && setStatusTarget(null)} onSubmit={handleUpdateStatus} />
      <AssignTechnicianDialog equipment={technicianTarget} onOpenChange={(open) => !open && setTechnicianTarget(null)} onSubmit={handleAssignTechnician} />
    </>
  );
};

export default Equipment;
