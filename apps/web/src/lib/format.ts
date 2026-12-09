export const gbp = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
export const num = (n: number) => new Intl.NumberFormat('en-GB').format(n);
export function ago(d: string | Date) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} mins ago`;
  if (s < 86400) { const h = Math.floor(s / 3600); return `${h} hour${h > 1 ? 's' : ''} ago`; }
  const dd = Math.floor(s / 86400); return `${dd} day${dd > 1 ? 's' : ''} ago`;
}
export const dateShort = (d: string | Date) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
export const STATUS_LABEL: Record<string, string> = { NEW: 'New', IN_PROGRESS: 'In Progress', REPLIED: 'Replied', COMPLETED: 'Completed', CLOSED: 'Closed', PROCESSING: 'Processing', SHIPPED: 'Shipped', DELIVERED: 'Delivered', CANCELLED: 'Cancelled', ACTIVE: 'Active', PENDING: 'Pending', REJECTED: 'Rejected', ARCHIVED: 'Archived', VERIFIED: 'Verified', UNDER_REVIEW: 'Under Review', RESUBMISSION: 'Resubmission', SUSPENDED: 'Suspended', BLOCKED: 'Blocked' };
export const STATUS_STYLE: Record<string, string> = {
  NEW: 'bg-red-50 text-red-600', IN_PROGRESS: 'bg-blue-50 text-blue-600', REPLIED: 'bg-amber-50 text-amber-600', COMPLETED: 'bg-green-50 text-green-600', CLOSED: 'bg-slate-100 text-slate-600',
  PROCESSING: 'bg-amber-50 text-amber-600', SHIPPED: 'bg-blue-50 text-blue-600', DELIVERED: 'bg-green-50 text-green-600', CANCELLED: 'bg-red-50 text-red-600',
  ACTIVE: 'bg-green-50 text-green-600', PENDING: 'bg-amber-50 text-amber-600', REJECTED: 'bg-red-50 text-red-600', ARCHIVED: 'bg-slate-100 text-slate-600',
  VERIFIED: 'bg-green-50 text-green-600', UNDER_REVIEW: 'bg-blue-50 text-blue-600', RESUBMISSION: 'bg-purple-50 text-purple-600', SUSPENDED: 'bg-red-50 text-red-600', BLOCKED: 'bg-red-50 text-red-600',
};
export const ROLE_LABEL: Record<string, string> = { CUSTOMER: 'Customer', TRADESPERSON: 'Tradesperson', SUPPLIER: 'Supplier', RETAILER: 'Retailer', ADMIN: 'Admin' };
