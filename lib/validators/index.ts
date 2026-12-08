import { z } from "zod";
import { isValidHttpsUrl } from "../links";

export const FCA_DEGREES = [
  "Administración",
  "Contaduría",
  "Informática",
  "Negocios Internacionales",
] as const;

export const STUDY_SHIFTS = ["matutino", "vespertino", "mixto"] as const;

export const httpsUrlSchema = z
  .string()
  .trim()
  .refine(isValidHttpsUrl, "Debe ser un enlace válido que inicie con https://");

export const clubApplicationSchema = z.object({
  fullName: z.string().trim().min(3, "Escribe tu nombre completo"),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{9}$/, "El número de cuenta UNAM debe tener exactamente 9 dígitos"),
  degree: z.enum(FCA_DEGREES, {
    errorMap: () => ({ message: "Selecciona tu licenciatura en la FCA" }),
  }),
  semester: z.coerce
    .number()
    .int()
    .min(1, "Semestre mínimo: 1")
    .max(12, "Semestre máximo: 12"),
  shift: z.enum(STUDY_SHIFTS, {
    errorMap: () => ({ message: "Selecciona tu turno" }),
  }),
  email: z.string().trim().email("Escribe un correo electrónico válido"),
  phone: z
    .string()
    .trim()
    .min(10, "Escribe un teléfono de al menos 10 dígitos")
    .max(20, "Teléfono demasiado largo"),
  priorExperience: z.string().trim().max(1500, "Máximo 1500 caracteres").default(""),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72, "Contraseña demasiado larga"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Correo electrónico inválido"),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

export const createExternalUserSchema = z.object({
  fullName: z.string().trim().min(3, "Nombre completo requerido"),
  email: z.string().trim().email("Correo inválido"),
  institution: z.string().trim().min(2, "Indica la institución de procedencia"),
  initialPassword: z
    .string()
    .min(8, "La contraseña inicial debe tener al menos 8 caracteres"),
  committeeId: z.string().uuid("Selecciona un comité").optional().or(z.literal("")),
  kind: z.enum(["delegate", "staff"]).default("delegate"),
  staffRole: z
    .enum(["president", "vice_president", "moderator", "conference_officer"])
    .optional(),
  delegationName: z.string().trim().optional(),
});

export const createCommitteeSchema = z.object({
  name: z.string().trim().min(3, "Nombre del comité requerido"),
  acronym: z.string().trim().min(2, "Siglas requeridas").max(16),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Usa solo minúsculas, números y guiones"),
  description: z.string().trim().max(1000).default(""),
  engine: z.enum(["un", "plenary"]),
  vetoEnabled: z.boolean().default(false),
  establishedTotal: z.coerce.number().int().min(0).max(300).default(15),
  startsAt: z.string().optional(),
});

export const createSubmissionSchema = z.object({
  activityId: z.string().uuid(),
  url: httpsUrlSchema,
  comment: z.string().trim().max(1000).default(""),
});
