import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createCustomer,
  getAllCustomers,
  searchCustomers,
  setCachedCustomers,
  updateCustomer,
} from "../api/searchApi";
import type { Customer, CustomerInput } from "../api/searchApi";
import { useRecentSearches } from "../hooks/useRecentSearches";
import { AddEditCustomerModal } from "../components/AddEditCustomerModal";

const CUSTOMERS_KEY = ["customers", "all"] as const;

type ModalState =
  | { mode: "add" }
  | { mode: "edit"; customer: Customer }
  | null;

export function SearchPage() {
  const [inputValue, setInputValue] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const queryClient = useQueryClient();

  const { recentSearches, isLoadingRecent, recentError, saveSearch, removeSearch, clearAll } =
    useRecentSearches();

  const trimmedInput = inputValue.trim();

  const searchMutation = useMutation({
    mutationFn: (query: string) => searchCustomers({ query }),
    onSuccess: (_data, query) => saveSearch(query),
  });

  function applyCustomerUpdate(updated: Customer[]) {
    setCachedCustomers(updated);
    queryClient.setQueryData(CUSTOMERS_KEY, updated);
  }

  const createMutation = useMutation({
    mutationFn: (input: CustomerInput) => createCustomer(input),
    onSuccess: (updated) => {
      applyCustomerUpdate(updated);
      setModal(null);
      setModalError(null);
    },
    onError: (err: Error) => setModalError(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CustomerInput> }) =>
      updateCustomer(id, input),
    onSuccess: (updated) => {
      applyCustomerUpdate(updated);
      setModal(null);
      setModalError(null);
    },
    onError: (err: Error) => setModalError(err.message),
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  function handleModalSave(data: CustomerInput) {
    setModalError(null);
    if (modal?.mode === "edit") {
      updateMutation.mutate({ id: modal.customer.id, input: data });
    } else {
      createMutation.mutate(data);
    }
  }

  function openAdd() {
    setModalError(null);
    createMutation.reset();
    setModal({ mode: "add" });
  }

  function openEdit(customer: Customer) {
    setModalError(null);
    updateMutation.reset();
    setModal({ mode: "edit", customer });
  }

  function closeModal() {
    setModal(null);
    setModalError(null);
  }

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function handleSearch(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    setDropdownOpen(false);
    searchMutation.mutate(trimmed);
  }

  function handleRecentClick(query: string) {
    setInputValue(query);
    handleSearch(query);
  }

  function handleClear() {
    setInputValue("");
    searchMutation.reset();
  }

  const allCustomersQuery = useQuery({
    queryKey: CUSTOMERS_KEY,
    queryFn: getAllCustomers,
    staleTime: Infinity,
  });

  const allCustomers = allCustomersQuery.data ?? [];

  const displayedCustomers = useMemo<Customer[]>(() => {
    const q = trimmedInput.toLowerCase();
    if (!q) return allCustomers;
    return allCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.accountNumber.toLowerCase().includes(q),
    );
  }, [allCustomers, trimmedInput]);

  const suggestedCustomers = trimmedInput ? displayedCustomers.slice(0, 5) : [];

  const hasRecent = recentSearches.length > 0;
  const hasSuggestions = suggestedCustomers.length > 0;
  const showDropdown = dropdownOpen && (hasRecent || hasSuggestions);

  const resultLabel = trimmedInput
    ? `${displayedCustomers.length} result${displayedCustomers.length !== 1 ? "s" : ""} for "${trimmedInput}"`
    : `All customers (${displayedCustomers.length})`;

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 font-sans">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Customer Search</h1>
        <button
          className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
          onClick={openAdd}
        >
          + Add Customer
        </button>
      </div>

      {/* ── Search bar ── */}
      <div ref={wrapperRef} className="relative mb-10">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              className="w-full px-4 py-3 pr-10 text-sm border border-gray-300 rounded-lg bg-white outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
              type="text"
              placeholder="Search by name, email, or account number…"
              value={inputValue}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setInputValue(e.target.value);
                setDropdownOpen(true);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleSearch(inputValue)}
            />
            {inputValue && (
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none"
                onClick={handleClear}
                title="Clear"
              >
                ×
              </button>
            )}
          </div>
          <button
            className="px-5 py-3 text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg transition whitespace-nowrap"
            onClick={() => handleSearch(inputValue)}
            disabled={searchMutation.isPending}
          >
            {searchMutation.isPending ? "Searching…" : "Search"}
          </button>
        </div>

        {/* ── Combined dropdown ── */}
        {showDropdown && (
          <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">

            {/* Recent searches */}
            {hasRecent && (
              <>
                <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-100">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-gray-400">
                    Recent searches
                  </span>
                  <button
                    className="text-xs text-red-500 hover:text-red-700 font-medium"
                    onClick={() => { clearAll(); setDropdownOpen(false); }}
                  >
                    Clear all
                  </button>
                </div>
                {isLoadingRecent && <p className="text-sm text-gray-400 px-4 py-3">Loading…</p>}
                {recentError && <p className="text-sm text-red-500 px-4 py-3">Failed to load.</p>}
                {recentSearches.map((item) => (
                  <div key={item.id} className="flex items-center hover:bg-gray-50 pr-2">
                    <button
                      className="flex-1 flex items-center gap-3 px-4 py-2.5 text-sm text-gray-800 text-left"
                      onClick={() => handleRecentClick(item.query)}
                    >
                      <span className="text-gray-400 text-xs">🕐</span>
                      {item.query}
                    </button>
                    <button
                      className="text-gray-300 hover:text-gray-500 text-xs px-2 py-1 rounded"
                      title="Remove"
                      onClick={(e) => { e.stopPropagation(); removeSearch(item.id); }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </>
            )}

            {/* Divider */}
            {hasRecent && hasSuggestions && (
              <div className="h-px bg-gray-100 my-1" />
            )}

            {/* Suggestions — one row per customer: name · email · account */}
            {hasSuggestions && (
              <>
                <div className="px-4 pt-3 pb-2 border-b border-gray-100">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-gray-400">
                    Suggestions
                  </span>
                </div>
                {suggestedCustomers.map((c) => (
                  <button
                    key={c.id}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-gray-50"
                    onClick={() => handleRecentClick(c.name)}
                  >
                    <span className="text-gray-400 text-xs shrink-0">🔍</span>
                    <span className="font-medium text-gray-900 shrink-0">{c.name}</span>
                    <span className="text-gray-400">·</span>
                    <span className="text-gray-500 truncate">{c.email}</span>
                    <span className="text-gray-400 shrink-0">·</span>
                    <span className="text-gray-400 text-xs shrink-0 font-mono">{c.accountNumber}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {allCustomersQuery.isError && (
        <p className="text-sm text-red-600 -mt-6 mb-6">
          Failed to load customers: {(allCustomersQuery.error as Error).message}
        </p>
      )}

      {searchMutation.isError && (
        <p className="text-sm text-red-600 -mt-6 mb-6">
          Error: {(searchMutation.error as Error).message}
        </p>
      )}

      {/* ── Customer card list ── */}
      <section>
        <div className="flex items-center gap-3 mb-5">
          <h2 className="text-base font-semibold text-gray-700">{resultLabel}</h2>
          {trimmedInput && (
            <button
              className="text-xs text-blue-600 hover:underline"
              onClick={handleClear}
            >
              Show all
            </button>
          )}
        </div>

        {allCustomersQuery.isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {!allCustomersQuery.isLoading && displayedCustomers.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">🔍</p>
            <p className="text-sm font-medium">No customers found</p>
            <p className="text-xs mt-1">Try a different name, email, or account number</p>
          </div>
        )}

        {!allCustomersQuery.isLoading && displayedCustomers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedCustomers.map((customer) => (
              <CustomerCard key={customer.id} customer={customer} onEdit={openEdit} />
            ))}
          </div>
        )}
      </section>

      {/* ── Modal ── */}
      {modal && (
        <AddEditCustomerModal
          initial={modal.mode === "edit" ? modal.customer : undefined}
          onSave={handleModalSave}
          onClose={closeModal}
          isSubmitting={isSubmitting}
          error={modalError}
        />
      )}
    </div>
  );
}

function CustomerCard({ customer, onEdit }: { customer: Customer; onEdit: (c: Customer) => void }) {
  const initials = customer.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex items-start gap-4 bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-blue-200 transition-all group">
      <div className="shrink-0 w-11 h-11 rounded-full bg-blue-100 text-blue-700 text-sm font-bold flex items-center justify-center">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900 truncate">{customer.name}</p>
        <p className="text-xs text-gray-500 truncate mt-0.5">{customer.email}</p>
        <div className="mt-2">
          <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-gray-400 bg-gray-100 rounded px-2 py-0.5">
            {customer.accountNumber}
          </span>
        </div>
      </div>
      <button
        className="shrink-0 text-xs text-gray-400 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition px-2 py-1 rounded hover:bg-blue-50"
        onClick={() => onEdit(customer)}
      >
        Edit
      </button>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="flex items-start gap-4 bg-white border border-gray-200 rounded-xl p-5 animate-pulse">
      <div className="shrink-0 w-11 h-11 rounded-full bg-gray-200" />
      <div className="flex-1 min-w-0 space-y-2 pt-1">
        <div className="h-3 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-200 rounded w-full" />
        <div className="h-4 bg-gray-100 rounded w-1/3 mt-1" />
      </div>
    </div>
  );
}
