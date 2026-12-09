import { z } from 'zod';

export const ROLES = ['CUSTOMER', 'TRADESPERSON', 'SUPPLIER', 'RETAILER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
/** Roles a user may choose themselves at sign-up (ADMIN is never self-service). */
export const SIGNUP_ROLES = ['CUSTOMER', 'TRADESPERSON', 'SUPPLIER', 'RETAILER'] as const;
export const BUSINESS_ROLES = ['TRADESPERSON', 'SUPPLIER', 'RETAILER'] as const;

export const ENQUIRY_STATUSES = ['NEW', 'IN_PROGRESS', 'REPLIED', 'COMPLETED', 'CLOSED'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export const ORDER_STATUSES = ['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;
export const PRODUCT_STATUSES = ['PENDING', 'ACTIVE', 'REJECTED', 'ARCHIVED'] as const;
export const VERIFICATION_STATUSES = ['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION'] as const;
export const USER_STATUSES = ['ACTIVE', 'PENDING', 'SUSPENDED', 'BLOCKED'] as const;

const email = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Must contain a letter')
  .regex(/[0-9]/, 'Must contain a number');

export const registerSchema = z.object({
  role: z.enum(SIGNUP_ROLES),
  name: z.string().trim().min(2).max(100),
  email,
  phone: z.string().trim().min(7).max(20).optional(),
  password: passwordSchema,
  businessName: z.string().trim().min(2).max(120).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const verifyOtpSchema = z.object({ email, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') });
export const resendOtpSchema = z.object({ email });
export const refreshSchema = z.object({ refreshToken: z.string().min(10) });
export const preRegisterSchema = z.object({ email, audience: z.enum(['customer', 'tradesperson']).default('customer') });

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  avatarUrl: z.string().url().max(500).nullable().optional(),
});
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema });

export const businessUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  addressLine: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  postcode: z.string().trim().max(10).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  website: z.string().url().max(200).nullable().optional(),
  logoUrl: z.string().max(500).nullable().optional(),
  coverUrl: z.string().max(500).nullable().optional(),
  openDays: z.string().max(40).optional(),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  services: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  tradeCategory: z.string().trim().max(60).nullable().optional(),
  categoryIds: z.array(z.string()).max(20).optional(),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(140),
  subtitle: z.string().trim().max(140).nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  sku: z.string().trim().min(1).max(40),
  brand: z.string().trim().max(60).nullable().optional(),
  categoryId: z.string().min(1),
  price: z.number().positive().max(1_000_000),
  unit: z.string().trim().min(1).max(20).default('piece'),
  stock: z.number().int().min(0).max(1_000_000),
  specs: z.record(z.string(), z.string().max(100)).default({}),
  imageUrls: z.array(z.string().max(500)).max(8).default([]),
  featured: z.boolean().optional(),
});
export const productUpdateSchema = productInputSchema.partial().extend({ status: z.enum(['ACTIVE', 'ARCHIVED', 'PENDING']).optional() });

export const enquiryCreateSchema = z.object({
  businessId: z.string().min(1),
  subject: z.string().trim().min(2).max(160).optional(),
  message: z.string().trim().min(2).max(2000),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(100000) })).max(20).default([]),
});
export const messageSchema = z.object({ body: z.string().trim().min(1).max(2000) });
export const enquiryStatusSchema = z.object({ status: z.enum(ENQUIRY_STATUSES) });
export const quotationSchema = z.object({
  amount: z.number().positive().max(10_000_000),
  note: z.string().trim().max(1000).optional(),
  validDays: z.number().int().min(1).max(90).default(14),
});
export const orderStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) });
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), body: z.string().trim().max(1000).optional() });

export const adminUserUpdateSchema = z.object({ status: z.enum(USER_STATUSES) });
export const adminVerificationDecisionSchema = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED', 'RESUBMISSION']),
  note: z.string().trim().max(500).optional(),
});
export const adminProductDecisionSchema = z.object({ status: z.enum(['ACTIVE', 'REJECTED', 'PENDING', 'ARCHIVED']) });
export const categorySchema = z.object({ name: z.string().trim().min(2).max(60), icon: z.string().max(30).default('package') });

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.string().max(30).optional(),
});

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }
export interface ApiError { error: { code: string; message: string; fields?: Record<string, string> } }
export interface SessionUser { id: string; email: string; name: string; role: Role; status: string; emailVerified: boolean; phone?: string | null; avatarUrl?: string | null; businessId?: string | null }
export interface AuthTokens { accessToken: string; refreshToken: string; user: SessionUser }

export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ email, code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'), newPassword: passwordSchema });
