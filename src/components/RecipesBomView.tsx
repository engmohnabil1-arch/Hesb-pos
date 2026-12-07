import React, { useState } from 'react';
import {
  ChefHat,
  Plus,
  Layers,
  TrendingUp,
  Check,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { BOMRecipe, Product, Currency, Dialect } from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  EmptyStateView,
  MetricCell,
  ModalShell,
  PageHeader,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface RecipesBomViewProps {
  recipes: BOMRecipe[];
  products?: Product[];
  currency: Currency;
  dialect: Dialect;
  onAddRecipe: (recipe: BOMRecipe) => void;
  onDeleteRecipe?: (recipeId: string) => void;
  onSyncCostToProduct?: (productId: string, newCost: number) => void;
  onSyncRecipeCostToProduct?: (productId: string, newCost: number, newPrice?: number) => void;
}

export const RecipesBomView: React.FC<RecipesBomViewProps> = ({
  recipes,
  products = [],
  currency,
  dialect,
  onAddRecipe,
  onDeleteRecipe,
  onSyncCostToProduct,
  onSyncRecipeCostToProduct,
}) => {
  const effectiveSyncCost = onSyncCostToProduct || onSyncRecipeCostToProduct;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [drinkName, setDrinkName] = useState('');
  const [sellingPrice, setSellingPrice] = useState<string>('185');
  const [syncedBanner, setSyncedBanner] = useState<string | null>(null);

  const [ingredientsList, setIngredientsList] = useState<
    { name: string; amount: string; unit: string; cost: string; inventoryProductId?: string }[]
  >([
    { name: '', amount: '150', unit: 'جرام', cost: '45' },
    { name: '', amount: '1', unit: 'حصة', cost: '18' },
  ]);

  const handleOpenNewRecipe = () => {
    const firstProd = products[0];
    if (firstProd) {
      setSelectedProductId(firstProd.id);
      setDrinkName(firstProd.nameEg);
      setSellingPrice(String(firstProd.price));
    } else {
      setSelectedProductId('custom');
      setDrinkName('');
      setSellingPrice('150');
    }
    setIngredientsList([
      { name: '', amount: '150', unit: 'جرام', cost: '45' },
      { name: '', amount: '1', unit: 'حصة', cost: '18' },
    ]);
    setIsModalOpen(true);
  };

  const handleAddIngredientRow = () => {
    setIngredientsList((prev) => [
      ...prev,
      { name: '', amount: '50', unit: 'جرام', cost: '10' },
    ]);
  };

  const handleRemoveIngredientRow = (index: number) => {
    if (ingredientsList.length <= 1) return;
    setIngredientsList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drinkName.trim()) return;

    const validIngredients = ingredientsList
      .filter((ing) => ing.name.trim())
      .map((ing) => ({
        name: ing.name.trim(),
        amount: parseFloat(ing.amount) || 1,
        unit: ing.unit || 'وحدة',
        cost: parseFloat(ing.cost) || 0,
        ...(ing.inventoryProductId ? { inventoryProductId: ing.inventoryProductId } : {}),
      }));

    if (validIngredients.length === 0) return;

    const totalCost = Number(
      validIngredients.reduce((s, i) => s + i.cost, 0).toFixed(2)
    );
    const price = parseFloat(sellingPrice) || totalCost * 2;
    const profitMargin =
      price > 0 ? Number((((price - totalCost) / price) * 100).toFixed(1)) : 0;

    const newRecipe: BOMRecipe = {
      id: `rec-${Date.now()}`,
      ...(selectedProductId && selectedProductId !== 'custom'
        ? { productId: selectedProductId }
        : {}),
      productName: drinkName.trim(),
      category: 'وجبات ومشروبات',
      sellingPrice: price,
      totalCost,
      profitMargin,
      ingredients: validIngredients,
    };

    onAddRecipe(newRecipe);

    if (selectedProductId && selectedProductId !== 'custom' && effectiveSyncCost) {
      effectiveSyncCost(selectedProductId, totalCost);
    }

    setIsModalOpen(false);
  };

  const avgMargin =
    recipes.length > 0
      ? Number(
          (
            recipes.reduce((s, r) => s + (r.profitMargin || 0), 0) /
            recipes.length
          ).toFixed(1)
        )
      : 0;
  const totalIngredientsCount = recipes.reduce(
    (s, r) => s + r.ingredients.length,
    0
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="تكاليف الريسبي والتصنيع المعياري"
        subtitle="حساب تكلفة مكونات كل وجبة أو مشروب بدقة ومزامنة التكلفة المعيارية مع أصناف المنيو"
        icon={<ChefHat className="h-5 w-5" />}
        actions={
          <button
            type="button"
            onClick={handleOpenNewRecipe}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-5 py-2.5 text-xs font-bold text-[var(--md-sys-color-on-primary)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة ريسبي جديد</span>
          </button>
        }
      />

      <div className="md3-kpi-strip grid-cols-1 sm:grid-cols-3">
        <MetricCell
          label="إجمالي الريسبيات المعتمدة"
          value={`${recipes.length} ريسبي`}
          icon={<ChefHat className="h-4 w-4" />}
        />
        <MetricCell
          label="متوسط هامش الربح"
          value={`${avgMargin}%`}
          tone={avgMargin >= 40 ? 'success' : 'warning'}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <MetricCell
          label="إجمالي بنود الخامات"
          value={`${totalIngredientsCount} مكون`}
          icon={<Layers className="h-4 w-4" />}
        />
      </div>

      {syncedBanner && (
        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs font-bold flex items-center gap-2">
          <Check className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
          <span>{syncedBanner}</span>
        </div>
      )}

      {recipes.length === 0 ? (
        <EmptyStateView
          icon={<ChefHat className="h-5 w-5" />}
          title="لا توجد وصفات معيارية مسجلة"
          description="أضف مكونات الوجبة أو المشروب ليحسب النظام التكلفة المباشرة وهامش الربح تلقائياً."
          action={
            <button
              type="button"
              onClick={handleOpenNewRecipe}
              className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer"
            >
              + إضافة أول ريسبي
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map((rec) => {
            const matchedProduct =
              (rec.productId ? products.find((p) => p.id === rec.productId) : undefined) ||
              products.find(
                (p) =>
                  p.nameEg === rec.productName ||
                  p.nameAr === rec.productName ||
                  p.nameEg.includes(rec.productName)
              );
            const marginTone =
              rec.profitMargin >= 50
                ? 'success'
                : rec.profitMargin >= 25
                ? 'warning'
                : 'danger';

            return (
              <div
                key={rec.id}
                className="md3-card-interactive overflow-hidden flex flex-col justify-between"
              >
                {/* Tier 1: Recipe Header */}
                <div className="p-4 sm:p-5 border-b border-[var(--md-sys-color-outline-variant)] flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                      {rec.productName}
                    </h4>
                    <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      سعر البيع:{' '}
                      <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {formatCurrency(rec.sellingPrice, currency, dialect)}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusIndicator
                      label={`ربح ${rec.profitMargin}%`}
                      tone={marginTone}
                    />
                    {onDeleteRecipe && (
                      <button
                        type="button"
                        onClick={() => onDeleteRecipe(rec.id)}
                        className="p-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 hover:border-[var(--md-sys-color-error-container)] dark:hover:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] transition-colors cursor-pointer"
                        title="حذف الريسبي"
                        aria-label="حذف الريسبي"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Tier 2: Ingredients Breakdown */}
                <div className="p-4 sm:p-5 flex-1 space-y-2">
                  <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                    <span>المكونات المعيارية للوحدة ({rec.ingredients.length})</span>
                  </div>
                  <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border-t border-[var(--md-sys-color-outline-variant)]">
                    {rec.ingredients.map((ing, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between py-2 text-xs gap-2"
                      >
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                          {ing.name}{' '}
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                            ({ing.amount} {ing.unit})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] shrink-0">
                          {formatCurrency(ing.cost, currency, dialect)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tier 3: Total Cost & Sync CTA */}
                <div className="px-4 py-3.5 sm:px-5 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">إجمالي التكلفة المباشرة</span>
                    <span className="font-mono tabular-nums font-extrabold text-sm text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                      {formatCurrency(rec.totalCost, currency, dialect)}
                    </span>
                  </div>

                  {matchedProduct && effectiveSyncCost && (
                    <button
                      type="button"
                      onClick={() => {
                        effectiveSyncCost(matchedProduct.id, rec.totalCost);
                        setSyncedBanner(
                          `تم تحديث تكلفة صنف «${matchedProduct.nameEg}» في المخزن إلى ${rec.totalCost} ج.م بنجاح`
                        );
                        setTimeout(() => setSyncedBanner(null), 4000);
                      }}
                      className="w-full py-2.5 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] hover:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)] font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>اعتماد التكلفة في كارت الصنف بالمنيو</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalShell
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="تسجيل ريسبي ومكونات صنف معياري"
        subtitle="اربط المكونات المعيارية بالصنف لحساب التكلفة وهامش الربح تلقائياً"
        icon={<ChefHat className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {products.length > 0 && (
            <div>
              <label className="block font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                اختر الصنف من المنيو (لتحديث تكلفته تلقائياً):
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedProductId(val);
                  if (val !== 'custom') {
                    const found = products.find((p) => p.id === val);
                    if (found) {
                      setDrinkName(found.nameEg);
                      setSellingPrice(String(found.price));
                    }
                  }
                }}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameEg} — بيع: {p.price} ج.م | تكلفة حالية: {p.cost} ج.م
                  </option>
                ))}
                <option value="custom">+ إدخال اسم وجبة / مشروب مخصص</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                اسم الوجبة / المشروب:
              </label>
              <input
                type="text"
                required
                value={drinkName}
                onChange={(e) => setDrinkName(e.target.value)}
                placeholder="مثال: ساندوتش زنجر سوبر"
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                سعر البيع للعميل (ج.م):
              </label>
              <input
                type="number"
                required
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">مكونات وخامات الوجبة:</span>
              <button
                type="button"
                onClick={handleAddIngredientRow}
                className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>إضافة خامة</span>
              </button>
            </div>

            {ingredientsList.map((ing, index) => (
              <div
                key={index}
                className="space-y-1.5 bg-[var(--md-sys-color-surface-container-low)] p-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]"
              >
                {products.length > 0 && (
                  <select
                    value={ing.inventoryProductId || ''}
                    onChange={(e) => {
                      const invId = e.target.value;
                      const invProd = products.find((p) => p.id === invId);
                      setIngredientsList((prev) =>
                        prev.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                inventoryProductId: invId || undefined,
                                name: invProd ? invProd.nameEg : row.name,
                              }
                            : row
                        )
                      );
                    }}
                    className="w-full h-8 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="">-- ربط بصنف خام في المخزن (اختياري للخصم التلقائي عند البيع) --</option>
                    {products
                      .filter((p) => p.id !== selectedProductId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          خامة: {p.nameEg} (متاح: {p.stock} {p.unit})
                        </option>
                      ))}
                  </select>
                )}
                <div className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    required={index === 0}
                    placeholder="اسم الخامة (مثال: صدور دجاج)"
                    value={ing.name}
                    onChange={(e) =>
                      setIngredientsList((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, name: e.target.value } : row
                        )
                      )
                    }
                    className="col-span-5 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[var(--md-sys-color-on-surface)] font-medium focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="الكمية"
                    value={ing.amount}
                    onChange={(e) =>
                      setIngredientsList((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, amount: e.target.value } : row
                        )
                      )
                    }
                    className="col-span-2 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-1.5 font-mono tabular-nums text-center text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <select
                    value={ing.unit}
                    onChange={(e) =>
                      setIngredientsList((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, unit: e.target.value } : row
                        )
                      )
                    }
                    className="col-span-2 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-1 font-medium text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    <option value="جرام">جرام</option>
                    <option value="مل">مل</option>
                    <option value="قطعة">قطعة</option>
                    <option value="حصة">حصة</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    placeholder="التكلفة (ج)"
                    value={ing.cost}
                    onChange={(e) =>
                      setIngredientsList((prev) =>
                        prev.map((row, i) =>
                          i === index ? { ...row, cost: e.target.value } : row
                        )
                      )
                    }
                    className="col-span-2 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-1.5 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] text-center focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <div className="col-span-1 text-center">
                    {ingredientsList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveIngredientRow(index)}
                        aria-label="حذف الخامة"
                        className="text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Check className="h-4 w-4" />
              <span>حفظ الريسبي وتحديث التكلفة</span>
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};

