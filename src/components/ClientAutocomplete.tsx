import React, { useEffect, useRef, useState } from 'react';
import { Search, X, MapPin, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Client } from '../types';

interface ClientAutocompleteProps {
  selectedClient: Client | null;
  onSelect: (client: Client | null) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function ClientAutocomplete({
  selectedClient,
  onSelect,
  placeholder = 'Escribe nombre, código o dirección del cliente...',
  autoFocus = false,
}: ClientAutocompleteProps) {
  const [query, setQuery] = useState(selectedClient ? `${selectedClient.code} · ${selectedClient.name}` : '');
  const [results, setResults] = useState<Client[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef(0);

  // Sync display text when selectedClient changes externally
  useEffect(() => {
    if (selectedClient) {
      setQuery(`${selectedClient.code} · ${selectedClient.name}`);
      setIsOpen(false);
    }
  }, [selectedClient]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced incremental server-side search across all clients
  useEffect(() => {
    const trimmed = query.trim();
    const selectedLabel = selectedClient ? `${selectedClient.code} · ${selectedClient.name}` : '';

    // Do not search if input is empty or matches already-selected label
    if (!trimmed || (selectedClient && trimmed === selectedLabel)) {
      setResults([]);
      setTotalMatches(0);
      setLoading(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          search: trimmed,
          limit: '20',
          offset: '0',
        });
        const res = await apiFetch<{ clients: Client[]; totalFiltered: number }>(
          `/api/clients?${params.toString()}`
        );
        if (requestSeqRef.current !== seq) return;
        setResults(res.clients);
        setTotalMatches(res.totalFiltered);
        setActiveIndex(res.clients.length > 0 ? 0 : -1);
      } catch {
        if (requestSeqRef.current !== seq) return;
        setResults([]);
        setTotalMatches(0);
      } finally {
        if (requestSeqRef.current === seq) {
          setLoading(false);
        }
      }
    }, 120);

    return () => window.clearTimeout(timer);
  }, [query, selectedClient]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (selectedClient) {
      onSelect(null);
    }
    setIsOpen(true);
  };

  const handlePick = (client: Client) => {
    onSelect(client);
    setQuery(`${client.code} · ${client.name}`);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setTotalMatches(0);
    onSelect(null);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length === 0 ? -1 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length === 0 ? -1 : prev <= 0 ? results.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      handlePick(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const trimmedQuery = query.trim();
  const hasTypedSearch = Boolean(trimmedQuery) && !selectedClient;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full pl-9 pr-8 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
            selectedClient ? 'border-emerald-400 text-slate-900 font-medium' : 'border-slate-300 text-slate-900'
          }`}
        />
        {(query || selectedClient) && (
          <button
            type="button"
            onClick={handleClear}
            title="Limpiar búsqueda"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {selectedClient && (
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-600 px-1">
          <span className="inline-flex items-center gap-1 truncate">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {selectedClient.address || 'Sin dirección'} · {selectedClient.district || 'Sin distrito'}
            </span>
          </span>
          <span
            className={`shrink-0 font-medium ${
              selectedClient.lat !== null && selectedClient.lng !== null
                ? 'text-emerald-700'
                : 'text-amber-700'
            }`}
          >
            {selectedClient.lat !== null && selectedClient.lng !== null ? 'Ubicado' : 'Sin ubicar'}
          </span>
        </div>
      )}

      {isOpen && !selectedClient && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
          {!hasTypedSearch ? (
            <div className="px-3.5 py-3 text-xs text-slate-500">
              Empieza a escribir el nombre, código o dirección del cliente para filtrar.
            </div>
          ) : loading ? (
            <div className="px-3.5 py-3 text-xs text-slate-500">Buscando coincidencias...</div>
          ) : results.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-slate-500">
              No se encontraron clientes con &ldquo;{trimmedQuery}&rdquo;.
            </div>
          ) : (
            <>
              <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span className="tabular-nums">
                  {totalMatches === 1
                    ? '1 cliente encontrado'
                    : `${totalMatches} clientes coinciden${totalMatches > 20 ? ' (mostrando 20)' : ''}`}
                </span>
                {totalMatches > 5 && <span>Sigue escribiendo para filtrar más</span>}
              </div>
              <ul className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                {results.map((c, idx) => {
                  const hasCoords = c.lat !== null && c.lng !== null;
                  const isActive = idx === activeIndex;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePick(c);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-start justify-between gap-2 ${
                          isActive ? 'bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            <span className="font-mono text-slate-600">{c.code}</span>
                            {' · '}
                            {c.address || 'Sin dirección'}
                            {c.district ? ` · ${c.district}` : ''}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-medium shrink-0 mt-0.5 ${
                            hasCoords ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          {hasCoords ? 'Ubicado' : 'Sin ubicar'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
