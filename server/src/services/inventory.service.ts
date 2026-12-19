import { isValidObjectId } from "mongoose";
import { InventoryItem } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { toDayKey } from "../utils/time.js";
import { CreateInventoryItemInput, StockAdjustmentInput } from "../schemas/inventory.schema.js";
import { logActivity } from "./activity.service.js";

/** The gym's calendar date. toISOString() gave the UTC date, which is yesterday in Colombo until 05:30. */
const todayISO = () => toDayKey(new Date());

type ItemStatus = "active" | "low" | "critical";

const deriveStatus = (stock: number, minStock: number): ItemStatus => {
  if (stock <= minStock * 0.25) return "critical";
  if (stock < minStock) return "low";
  return "active";
};

const toClientItem = (doc: any) => ({
  id: String(doc._id),
  name: doc.name,
  category: doc.category,
  stock: doc.stock,
  minStock: doc.minStock,
  supplier: doc.supplier,
  status: deriveStatus(doc.stock, doc.minStock),
  movements: doc.movements.map((m: any) => ({ date: m.date, direction: m.direction, quantity: m.quantity, note: m.note })),
});

export async function listInventory() {
  const items = await InventoryItem.find().sort({ name: 1 });
  return items.map(toClientItem);
}

export async function createInventoryItem(input: CreateInventoryItemInput, actorId?: string) {
  // The opening stock is recorded as a movement, so the history adds up to the current count.
  const movements = input.stock > 0 ? [{ date: todayISO(), direction: "add", quantity: input.stock, note: "Opening stock" }] : [];
  const created = await InventoryItem.create({ ...input, movements });
  await logActivity("inventory.item_added", `${created.name} added to inventory (${created.stock} in stock)`, actorId);
  return toClientItem(created);
}

export async function adjustStock(id: string, input: StockAdjustmentInput, actorId?: string) {
  if (!isValidObjectId(id)) throw ApiError.notFound("Inventory item not found");

  const delta = input.direction === "add" ? input.quantity : -input.quantity;
  const movement = { date: todayISO(), direction: input.direction, quantity: input.quantity, note: input.note ?? null };

  // One atomic update: the stock check and the change can't be split by a concurrent adjustment, so two
  // removals can't both pass the check against the same stock and drive it below zero.
  const before = await InventoryItem.findOneAndUpdate(
    input.direction === "remove" ? { _id: id, stock: { $gte: input.quantity } } : { _id: id },
    { $inc: { stock: delta }, $push: { movements: movement } },
    { new: false },
  );

  if (!before) {
    const current = await InventoryItem.findById(id, { stock: 1 });
    if (!current) throw ApiError.notFound("Inventory item not found");
    throw ApiError.badRequest(`Cannot remove ${input.quantity} units — only ${current.stock} in stock.`);
  }

  const previousStatus = deriveStatus(before.stock, before.minStock);
  const updated = toClientItem({ ...before.toObject(), stock: before.stock + delta, movements: [...before.movements, movement] });

  if (input.direction === "add") {
    await logActivity("inventory.restocked", `${before.name} restocked (+${input.quantity} units)`, actorId);
  }

  // Only when the item crosses into a worse state; a restock that leaves it still low isn't news.
  const severity = { active: 0, low: 1, critical: 2 } as const;
  if (severity[updated.status] > severity[previousStatus]) {
    await logActivity(
      "inventory.low_stock",
      `${before.name} stock ${updated.status === "critical" ? "critically low" : "running low"} (${updated.stock} left)`,
      actorId,
    );
  }

  return updated;
}
