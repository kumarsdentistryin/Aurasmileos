import { z } from 'zod'
import { STAFF_ROLES } from '@/lib/roles'

const optionalText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value) => value || undefined)

const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined)
  .refine((value) => !value || !Number.isNaN(Date.parse(value)), 'Enter a valid date')

export const createStaffSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid staff email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{6,19}$/, 'Enter a valid staff phone number'),
  role: z.enum(STAFF_ROLES, { message: 'Choose a valid staff role' }),
  password: z.string().min(1, 'Temporary password is required'),
  dateOfBirth: optionalDate,
  gender: z
    .enum(['MALE', 'FEMALE', 'OTHER'])
    .optional()
    .or(z.literal('').transform(() => undefined)),
  alternatePhone: optionalText,
  address: optionalText,
  city: optionalText,
  state: optionalText,
  pincode: optionalText,
  aadharNumber: optionalText,
  panNumber: optionalText,
  qualification: optionalText,
  specialization: optionalText,
  licenseNumber: optionalText,
  joiningDate: optionalDate,
  salary: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return undefined
      return typeof value === 'number' ? value : Number(value)
    })
    .refine((value) => value === undefined || (Number.isFinite(value) && value >= 0), {
      message: 'Salary must be a valid amount',
    }),
  bankAccountNo: optionalText,
  bankIfsc: optionalText,
  emergencyContact: optionalText,
  emergencyPhone: optionalText,
})

export type CreateStaffInput = z.infer<typeof createStaffSchema>
