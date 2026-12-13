import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import type { Currency, Dialect, Product } from '../../../types';
import { formatCurrency } from '../../../utils/formatters';
import { cn } from '../../../lib/utils';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../ui/table';

export type InventoryStockStatus = 'normal' | 'low' | 'out' | 'expired';

export interface InventoryStatusInfo {
  status: InventoryStockStatus;
  label: string;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  rowClassName?: string;
}

/**
 * SECURITY (audit T6): تصنيف حالة المخزون للعرض فقط.
 * يقارن `stock` و`lowStockThreshold` و`expiryDate` القادمة من الأعلى —
 * لا يكتب أي قيمة مخزون ولا يخصم شيئًا.
 */
export function getInventoryStatus(
  product: Product,
  now: Date = new Date(),
): InventoryStatusInfo {
  const expiryTime = product.expiryDate
    ? new Date(product.expiryDate).getTime()
    : Number.NaN;
  if (Number.isFinite(expiryTime) && expiryTime < now.getTime()) {
    return {
      status: 'expired',
      label: 'منتهٍ',
      variant: 'destructive',
      rowClassName: 'bg-destructive/5',
    };
  }
  if (product.trackStock === false) {
    return { status: 'normal', label: 'خدمة', variant: 'outline' };
  }
  if (product.stock <= 0) {
    return {
      status: 'out',
      label: 'ناقص',
      variant: 'destructive',
      rowClassName: 'bg-destructive/5',
    };
  }
  if (
    typeof product.lowStockThreshold === 'number' &&
    product.lowStockThreshold > 0 &&
    product.stock <= product.lowStockThreshold
  ) {
    return {
      status: 'low',
      label: 'قارب على النفاد',
      variant: 'secondary',
      rowClassName: 'bg-accent/40',
    };
  }
  return { status: 'normal', label: 'طبيعي', variant: 'outline' };
}

const inventoryFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

const columnHelper = createColumnHelper<typeof inventoryFeatures, Product>();

export interface InventoryTableProps {
  products: Product[];
  currency?: Currency;
  dialect?: Dialect;
  pageSize?: number;
  searchPlaceholder?: string;
  onEditProduct?: (product: Product) => void;
  onTransferProduct?: (product: Product) => void;
  onCountProduct?: (product: Product) => void;
  onAdjustStock?: (product: Product) => void;
  formatMoney?: (amount: number) => string;
  emptyTitle?: string;
  emptyHint?: string;
}

export const InventoryTable: React.FC<InventoryTableProps> = ({
  products,
  currency = 'EGP',
  dialect = 'ar',
  pageSize = 15,
  searchPlaceholder = 'ابحث بالاسم أو الباركود أو SKU…',
  onEditProduct,
  onTransferProduct,
  onCountProduct,
  onAdjustStock,
  formatMoney,
  emptyTitle = 'لا توجد عناصر مطابقة',
  emptyHint = 'جرّب تغيير كلمة البحث.',
}) => {
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize,
  });

  const fmt = (amount: number) =>
    formatMoney ? formatMoney(amount) : formatCurrency(amount, currency, dialect);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor(
          (row) => row.nameEg || row.nameAr || row.nameEn || row.sku,
          {
            id: 'name',
            header: 'الاسم',
            cell: (info) => (
              <span className="block max-w-56 truncate font-semibold">
                {String(info.getValue() ?? '')}
              </span>
            ),
            sortUndefined: 'last',
          },
        ),
        columnHelper.accessor((row) => row.barcode || row.sku, {
          id: 'code',
          header: 'الباركود / SKU',
          cell: (info) => (
            <span className="tabular-nums text-muted-foreground">
              {String(info.getValue() ?? '—')}
            </span>
          ),
          enableSorting: false,
        }),
        columnHelper.accessor((row) => row.categoryNameAr || row.category, {
          id: 'category',
          header: 'التصنيف',
          cell: (info) => (
            <span className="text-muted-foreground">
              {String(info.getValue() ?? '—')}
            </span>
          ),
        }),
        columnHelper.accessor((row) => row.price, {
          id: 'price',
          header: 'السعر',
          cell: (info) => (
            <span className="text-base font-extrabold tabular-nums text-primary">
              {fmt(Number(info.getValue() ?? 0))}
            </span>
          ),
        }),
        columnHelper.accessor((row) => row.stock, {
          id: 'stock',
          header: 'الكمية',
          cell: (info) => (
            <span className="text-base tabular-nums font-extrabold">
              {info.row.original.trackStock === false ? '—' : Number(info.getValue() ?? 0)}
            </span>
          ),
        }),
        columnHelper.accessor((row) => row.lowStockThreshold, {
          id: 'minStock',
          header: 'الحد الأدنى',
          cell: (info) => (
            <span className="tabular-nums text-muted-foreground">
              {Number(info.getValue() ?? 0)}
            </span>
          ),
          enableSorting: false,
        }),
        columnHelper.accessor(
          (row) => getInventoryStatus(row).status,
          {
            id: 'status',
            header: 'الحالة',
            cell: (info) => {
              const statusInfo = getInventoryStatus(info.row.original);
              return (
                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              );
            },
            enableSorting: false,
          },
        ),
        columnHelper.display({
          id: 'actions',
          header: 'إجراءات',
          cell: (info) => (<div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEditProduct?.(info.row.original)}
              disabled={!onEditProduct}
            >
              تعديل
            </Button>
            {onTransferProduct ? (<Button type="button" variant="outline" size="sm" onClick={() => onTransferProduct(info.row.original)}>تحويل</Button>) : null}
            {onCountProduct ? (<Button type="button" variant="outline" size="sm" onClick={() => onCountProduct(info.row.original)}>جرد</Button>) : null}
            {onAdjustStock ? (<Button type="button" variant="outline" size="sm" onClick={() => onAdjustStock(info.row.original)}>تعديل رصيد</Button>) : null}
            </div>),
          enableSorting: false,
        }),
      ]),
    // `fmt` تتغير مع currency/formatMoney فقط — إعادة البناء مقصودة عندها
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currency, dialect, formatMoney, onEditProduct, onTransferProduct, onCountProduct, onAdjustStock],
  );

  const table = useTable({
    features: inventoryFeatures,
    columns,
    data: products,
    state: {
      globalFilter,
      sorting,
      columnFilters,
      pagination,
    },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: (column) =>
      column.id !== 'actions' && column.id !== 'status',
    initialState: { pagination: { pageIndex: 0, pageSize } },
  });

  const rows = table.getRowModel().rows;
  const pageCount = table.getPageCount();
  const currentPage = pagination.pageIndex + 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={globalFilter ?? ''}
          onChange={(event) => {
            setGlobalFilter(event.target.value);
            table.setPageIndex(0);
          }}
          placeholder={searchPlaceholder}
          className="h-11 ps-9 text-base"
          aria-label="بحث المخزون"
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 font-semibold hover:text-foreground"
                          onClick={() => header.column.toggleSorting()}
                          aria-label={`فرز حسب ${String(
                            header.column.columnDef.header ?? '',
                          )}`}
                        >
                          <table.FlexRender header={header} />
                          {sorted === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center">
                  <p className="font-semibold text-foreground">{emptyTitle}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {emptyHint}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const statusInfo = getInventoryStatus(row.original);
                return (
                  <TableRow
                    key={row.id}
                    className={cn(statusInfo.rowClassName)}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          صفحة {currentPage} من {Math.max(pageCount, 1)} · {products.length}{' '}
          صنفًا
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="الصفحة السابقة"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="الصفحة التالية"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
