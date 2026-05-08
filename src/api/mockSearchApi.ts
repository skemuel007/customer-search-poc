export interface Customer {
  id: string;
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

const MOCK_CUSTOMERS: Customer[] = [
  { id: "1", name: "John Smith", email: "john.smith@example.com", accountNumber: "ACC-001" },
  { id: "2", name: "Sarah Johnson", email: "sarah.johnson@example.com", accountNumber: "ACC-002" },
  { id: "3", name: "Michael Brown", email: "michael.brown@example.com", accountNumber: "ACC-003" },
  { id: "4", name: "Emily Davis", email: "emily.davis@example.com", accountNumber: "ACC-004" },
  { id: "5", name: "David Wilson", email: "david.wilson@example.com", accountNumber: "ACC-005" },
  { id: "6", name: "Grace Adams", email: "grace.adams@example.com", accountNumber: "ACC-006" },
  { id: "7", name: "Daniel Thompson", email: "daniel.thompson@example.com", accountNumber: "ACC-007" },
  { id: "8", name: "Rebecca White", email: "rebecca.white@example.com", accountNumber: "ACC-008" },
  { id: "9", name: "Samuel Green", email: "samuel.green@example.com", accountNumber: "ACC-009" },
  { id: "10", name: "Hannah Clark", email: "hannah.clark@example.com", accountNumber: "ACC-010" },
];

export function getAllCustomers(): Customer[] {
  return [...MOCK_CUSTOMERS];
}

// In-memory store — simulates server-side state
let recentSearchesStore: RecentSearch[] = [];

export interface Suggestion {
  label: string; // display text
  type: "name" | "email" | "accountNumber";
}

export function getSuggestions(query: string): Suggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: Suggestion[] = [];
  const seen = new Set<string>();

  for (const c of MOCK_CUSTOMERS) {
    if (c.name.toLowerCase().includes(q)) {
      if (!seen.has(c.name)) { seen.add(c.name); results.push({ label: c.name, type: "name" }); }
    }
    if (c.email.toLowerCase().includes(q)) {
      if (!seen.has(c.email)) { seen.add(c.email); results.push({ label: c.email, type: "email" }); }
    }
    if (c.accountNumber.toLowerCase().includes(q)) {
      if (!seen.has(c.accountNumber)) { seen.add(c.accountNumber); results.push({ label: c.accountNumber, type: "accountNumber" }); }
    }
  }

  return results.slice(0, 10);
}

export async function searchCustomers(input: { query: string }): Promise<Customer[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));

  const q = input.query.trim().toLowerCase();
  if (!q) return [];

  return MOCK_CUSTOMERS.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.accountNumber.toLowerCase().includes(q)
  );
}

export async function getRecentSearches(): Promise<RecentSearch[]> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return [...recentSearchesStore];
}

export async function removeRecentSearch(id: string): Promise<RecentSearch[]> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  recentSearchesStore = recentSearchesStore.filter((s) => s.id !== id);
  return [...recentSearchesStore];
}

export async function clearAllRecentSearches(): Promise<RecentSearch[]> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  recentSearchesStore = [];
  return [];
}

export async function saveRecentSearch(input: {
  query: string;
  searchArea: "customers";
}): Promise<RecentSearch[]> {
  await new Promise((resolve) => setTimeout(resolve, 150));

  const trimmed = input.query.trim();
  if (!trimmed) return [...recentSearchesStore];

  const now = new Date().toISOString();

  // Remove existing entry for the same query (case-insensitive dedup)
  recentSearchesStore = recentSearchesStore.filter(
    (s) => s.query.toLowerCase() !== trimmed.toLowerCase()
  );

  // Add to top
  recentSearchesStore.unshift({
    id: crypto.randomUUID(),
    query: trimmed,
    searchArea: input.searchArea,
    lastSearchedAt: now,
  });

  // Keep only latest 10
  recentSearchesStore = recentSearchesStore.slice(0, 10);

  return [...recentSearchesStore];
}
