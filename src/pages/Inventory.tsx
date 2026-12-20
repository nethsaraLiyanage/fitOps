import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { DataTable, Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TableSearch } from "@/components/shared/TableSearch";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AddInventoryDialog, InventoryFormValues } from "@/components/inventory/AddInventoryDialog";
import { StockAdjustmentDialog, StockAdjustmentValues } from "@/components/inventory/StockAdjustmentDialog";
import { useAddInventoryItem, useAdjustStock, useInventoryQuery } from "@/components/inventory/use-inventory";
import { InventoryItem, StockDirection } from "@/components/inventory/inventory-data";
import { toast } from "sonner";
import { QueryErrorBanner } from "@/components/shared/QueryErrorBanner";
import { useSearchParams } from "react-router-dom";

const columns: Column<InventoryItem>[] = [
  { key: "name", label: "Item", sortable: true, render: (row) => <span className="font-medium text-foreground">{row.name}</span> },
  { key: "category", label: "Category", sortable: true },
  {
    key: "stock",
    label: "Stock",
    sortable: true,
    render: (row) => (
      <div className="flex items-center gap-2">
        <span className="text-foreground">{row.stock}</span>
        <span className="text-xs text-muted-foreground">/ {row.minStock} min</span>
      </div>
    ),
  },
  { key: "supplier", label: "Supplier", sortable: true },
  // Sorted by severity rather than alphabetically, so "critical" comes before "low".
  { key: "status", label: "Status", sortable: (row) => ({ critical: 0, low: 1, active: 2 })[row.status] ?? 3, render: (row) => <StatusBadge status={row.status} /> },
];

const Inventory = () => {
  const inventoryQuery = useInventoryQuery();
  const { data: inventory = [] } = inventoryQuery;
  const addItem = useAddInventoryItem();
  const adjustStock = useAdjustStock();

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
  const [adjustDirection, setAdjustDirection] = useState<StockDirection | null>(null);

  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const filtered = term ? inventory.filter((i) => [i.name, i.category, i.supplier].some((f) => f?.toLowerCase().includes(term))) : inventory;

  // Looked up rather than stored so stock adjustments show up in the open profile.
  const selected = inventory.find((i) => i.id === selectedId) ?? null;

  // Each handler resolves once the save succeeded; a rejection keeps its dialog open with the message.
  const handleAdd = async (values: InventoryFormValues) => {
    const created = await addItem.mutateAsync(values);
    toast.success("Item added", { description: `${created.name} · ${created.stock} in stock` });
  };

  const handleAdjustStock = async (values: StockAdjustmentValues) => {
    if (!selected || !adjustDirection) return;
    const updated = await adjustStock.mutateAsync({
      id: selected.id,
      direction: adjustDirection,
      quantity: values.quantity,
      note: values.note,
    });
    toast.success(adjustDirection === "add" ? "Stock added" : "Stock removed", {
      description: `${updated.name} · now ${updated.stock} in stock`,
    });
  };

  return (
    <>
      <PageHeader
        title="Inventory"
        description={`${inventory.filter((i) => i.status === "critical" || i.status === "low").length} items need attention`}
        action={{ label: "Add Item", icon: Plus, onClick: () => setAddOpen(true) }}
      />
      <QueryErrorBanner queries={[inventoryQuery]} />

      <Dialog open={!!selected} onOpenChange={() => setSelectedId(null)}>
        <div className="mb-4">
          <TableSearch value={search} onChange={setSearch} placeholder="Search items, category or supplier…" />
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          loading={inventoryQuery.isPending}
          emptyMessage={inventory.length ? "No items match your search." : "No inventory items yet."}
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
                  <p className="text-xs text-muted-foreground">Current Stock</p>
                  <p className="text-xl font-bold text-foreground">{selected.stock}</p>
                </div>
                <div className="glass-card p-3">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Stock Movement</h4>
                {selected.movements.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No stock movements logged yet.</p>
                ) : (
                  <div className="space-y-2">
                    {[...selected.movements].reverse().map((entry, i) => (
                      <div key={i} className="flex justify-between items-center py-2 border-b border-border last:border-0">
                        <div>
                          <p className="text-sm text-foreground">
                            {entry.direction === "add" ? "Restocked" : "Used"} {entry.direction === "add" ? "+" : "-"}
                            {entry.quantity} units
                            {entry.note ? ` · ${entry.note}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">{entry.date}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button size="sm" onClick={() => setAdjustDirection("add")}>Add Stock</Button>
                <Button variant="outline" size="sm" onClick={() => setAdjustDirection("remove")}>Remove Stock</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AddInventoryDialog open={addOpen} onOpenChange={setAddOpen} onSubmit={handleAdd} />
      <StockAdjustmentDialog
        item={selected}
        direction={adjustDirection}
        onOpenChange={(open) => !open && setAdjustDirection(null)}
        onSubmit={handleAdjustStock}
      />
    </>
  );
};

export default Inventory;
