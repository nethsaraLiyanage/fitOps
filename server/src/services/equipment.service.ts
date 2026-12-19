import { Equipment } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { toDayKey } from "../utils/time.js";
import { AddMaintenanceLogInput, CreateEquipmentInput, UpdateEquipmentStatusInput } from "../schemas/equipment.schema.js";
import { logActivity } from "./activity.service.js";

/** The gym's calendar date, not UTC's (which lags Colombo by a day until 05:30). */
const todayISO = () => toDayKey(new Date());

const toClientEquipment = (doc: any) => ({
  id: String(doc._id),
  name: doc.name,
  category: doc.category,
  condition: doc.condition,
  lastMaintenance: doc.lastMaintenance,
  status: doc.status,
  technician: doc.technician,
  maintenanceLogs: doc.maintenanceLogs.map((log: any) => ({
    date: log.date,
    action: log.action,
    technician: log.technician,
  })),
});

export async function listEquipment() {
  const equipment = await Equipment.find().sort({ name: 1 });
  return equipment.map(toClientEquipment);
}

export async function createEquipment(input: CreateEquipmentInput, actorId?: string) {
  const created = await Equipment.create({ ...input, status: "working", lastMaintenance: null, maintenanceLogs: [] });
  await logActivity("equipment.added", `${created.name} added to equipment`, actorId);
  return toClientEquipment(created);
}

export async function updateStatus(id: string, input: UpdateEquipmentStatusInput, actorId?: string) {
  const equipment = await Equipment.findById(id);
  if (!equipment) throw ApiError.notFound("Equipment not found");

  equipment.status = input.status;
  await equipment.save();
  await logActivity("equipment.status_changed", `${equipment.name} marked ${input.status}`, actorId);

  return toClientEquipment(equipment);
}

export async function addMaintenanceLog(id: string, input: AddMaintenanceLogInput, actorId?: string) {
  const equipment = await Equipment.findById(id);
  if (!equipment) throw ApiError.notFound("Equipment not found");

  const date = todayISO();
  equipment.maintenanceLogs.push({ date, action: input.action, technician: input.technician });
  equipment.technician = input.technician;
  equipment.lastMaintenance = date;
  await equipment.save();
  await logActivity("equipment.maintenance_logged", `${equipment.name} assigned to ${input.technician}`, actorId);

  return toClientEquipment(equipment);
}
