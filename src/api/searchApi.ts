const BASE = "http://localhost:3000/api";

export interface Customer {
  id: string;
  name: string;
  email: string;
  accountNumber: string;
}

export interface CustomerInput {
  name: string;
  email: string;
  accountNumber: string;
}

export interface RecentSearch {
  id: string;
  query: string;
  searchArea: "customers";
  lastSearchedAt: string;
}

export interface Suggestion {
  label: string;
  type: "name" | "email" | "accountNumber";
}

function extractMessage(body: string, fallback: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string | string[] };
    const msg = parsed.message;
    return Array.isArray(msg) ? msg.join(", ") : (msg ?? fallback);
  } catch {
    return fallback;
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(extractMessage(text, `POST ${path} failed: ${res.status}`));
  }
  return res.json() as Promise<T>;
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(extractMessage(text, `PATCH ${path} failed: ${res.status}`));
  }
  return res.json() as Promise<T>;
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// Module-level cache kept in sync with the TanStack Query ["customers","all"] entry
let cachedCustomers: Customer[] = [];

export async function getAllCustomers(): Promise<Customer[]> {
  if (cachedCustomers.length > 0) return cachedCustomers;
  const data = await get<Customer[]>("/customers");
  cachedCustomers = data;
  return data;
}

export function setCachedCustomers(customers: Customer[]): void {
  cachedCustomers = customers;
}

export function searchCustomers(input: { query: string }): Promise<Customer[]> {
  const q = encodeURIComponent(input.query.trim());
  return get<Customer[]>(`/customers/search?q=${q}`);
}

export function createCustomer(input: CustomerInput): Promise<Customer[]> {
  return post<Customer[]>("/customers", input);
}

export function updateCustomer(id: string, input: Partial<CustomerInput>): Promise<Customer[]> {
  return patch<Customer[]>(`/customers/${id}`, input);
}

export function getRecentSearches(): Promise<RecentSearch[]> {
  return get<RecentSearch[]>("/recent-searches");
}

export function saveRecentSearch(input: {
  query: string;
  searchArea: "customers";
}): Promise<RecentSearch[]> {
  return post<RecentSearch[]>("/recent-searches", input);
}

export function removeRecentSearch(id: string): Promise<RecentSearch[]> {
  return del<RecentSearch[]>(`/recent-searches/${id}`);
}

export function clearAllRecentSearches(): Promise<RecentSearch[]> {
  return del<RecentSearch[]>("/recent-searches");
}
