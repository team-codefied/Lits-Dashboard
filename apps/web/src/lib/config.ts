export const API_URL: string = (import.meta.env.PUBLIC_API_URL as string | undefined) ?? 'http://localhost:4000';
export const API = `${API_URL}/api/v1`;
