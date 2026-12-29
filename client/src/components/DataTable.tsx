import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { TableSpec } from "../types/analytics";
import { formatValue } from "../utils/exportUtils";

export function DataTable({ table }: { table: TableSpec }) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [asc, setAsc] = useState(true);

  const sortedRows = useMemo(() => {
    if (!sortKey) return table.rows;
    return [...table.rows].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === "number" && typeof vb === "number") {
        return asc ? va - vb : vb - va;
      }
      return asc
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [table.rows, sortKey, asc]);

  function toggleSort(key: string) {
    if (sortKey === key) setAsc(!asc);
    else {
      setSortKey(key);
      setAsc(true);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/70">
      <div className="overflow-x-auto max-h-80">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-900 sticky top-0 border-b border-slate-800">
            <tr>
              {table.columns.map((col) => {
                const isActive = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    aria-sort={isActive ? (asc ? "ascending" : "descending") : "none"}
                    className="px-3.5 py-2.5 font-semibold text-slate-300 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-white transition"
                    >
                      {col.label}
                      {isActive ? (
                        asc ? (
                          <ArrowUp className="h-3 w-3 text-blue-400" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-blue-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-500" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.columns.length}
                  className="px-3.5 py-6 text-center text-slate-400"
                >
                  No matching records found.
                </td>
              </tr>
            ) : (
              sortedRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-900/60 transition">
                  {table.columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-3.5 py-2 text-slate-200 whitespace-nowrap ${
                        col.format !== "text" ? "tabular-nums" : ""
                      }`}
                    >
                      {formatValue(row[col.key], col.format)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
