import { z } from "zod";
import { biometricIdSchema } from "./device.schema.js";

/** A real calendar date as YYYY-MM-DD; "2026-02-31" is rejected rather than rolled into March. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, "Not a real date");

export const createMemberSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Max 100 characters"),
  nic: z
    .string()
    .trim()
    .min(1, "NIC is required")
    .regex(/^(\d{9}[VvXx]|\d{12})$/, "Use 9 digits + V/X or 12 digits"),
  email: z.string().trim().email("Invalid email address").max(255, "Max 255 characters"),
  phone: z.string().trim().min(5, "Phone is required").max(20, "Max 20 characters"),
  plan: z.enum(["Basic", "Premium"]),
  paymentMethod: z.enum(["Monthly", "Annual"]),
  status: z.enum(["active", "expired"]),
  joined: isoDateSchema,
});

export type CreateMemberInput = z.infer<typeof createMemberSchema>;

/** Contact details and plan. Status has its own route; the payment method is fixed once billing has started. */
export const updateMemberSchema = createMemberSchema
  .pick({ name: true, nic: true, email: true, phone: true, plan: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

export const updateMemberStatusSchema = z.object({
  status: z.enum(["active", "expired"]),
});

export type UpdateMemberStatusInput = z.infer<typeof updateMemberStatusSchema>;

export const updatePaymentSchema = z
  .object({
    status: z.enum(["paid", "pending", "overdue"]).optional(),
    verified: z.boolean().optional(),
    paidOn: isoDateSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;

/** null un-enrols the member, freeing the ID for someone else. */
export const updateBiometricIdSchema = z.object({
  biometricId: biometricIdSchema.nullable(),
});

export type UpdateBiometricIdInput = z.infer<typeof updateBiometricIdSchema>;
