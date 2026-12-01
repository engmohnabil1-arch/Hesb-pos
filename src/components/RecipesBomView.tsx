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
        title="تكاليف الريسبي والتصنيع المعياري (BOM Costing)"
        subtitle="حساب تكلفة مكونات كل وجبة أو مشروب بدقة ومزامنة التكلفة المعيارية مع أصناف المنيو"
        icon={<ChefHat className="h-5 w-5" />}
        actions={
          <button
            type="button"
            onClick={handleOpenNewRecipe}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] px-4 py-2.5 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة ريسبي جديد</span>
          </button>
        }
      />

      <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E5E7EB]">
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
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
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
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer"
            >
              + إضافة أول ريسبي
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map((rec) => {
            const matchedProduct = products.find(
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
                <div className="p-4 sm:p-5 border-b border-[#F1F5F9] flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-[#0F172A] text-sm truncate">
                      {rec.productName}
                    </h4>
                    <div className="text-[11px] font-medium text-[#64748B] mt-0.5">
                      سعر البيع:{' '}
                      <strong className="font-mono tabular-nums text-[#0F172A]">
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
                        className="p-1.5 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] hover:bg-rose-50 hover:border-rose-200 text-[#64748B] hover:text-rose-700 transition-colors cursor-pointer"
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
                  <div className="text-[11px] font-bold text-[#64748B] flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[#475569]" />
                    <span>المكونات المعيارية للوحدة ({rec.ingredients.length})</span>
                  </div>
                  <div className="divide-y divide-[#F1F5F9] border-t border-[#F1F5F9]">
                    {rec.ingredients.map((ing, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between py-2 text-xs gap-2"
                      >
                        <span className="font-semibold text-[#334155] truncate">
                          {ing.name}{' '}
                          <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                            ({ing.amount} {ing.unit})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[#0F172A] shrink-0">
                          {formatCurrency(ing.cost, currency, dialect)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tier 3: Total Cost & Sync CTA */}
                <div className="px-4 py-3.5 sm:px-5 border-t border-[#E5E7EB] bg-[#F8FAFC] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#475569]">إجمالي التكلفة المباشرة</span>
                    <span className="font-mono tabular-nums font-extrabold text-sm text-rose-700">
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
                      className="w-full py-2 px-3 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#0F172A] hover:text-white hover:border-[#0F172A] text-[#0F172A] font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
        title="تسجيل ريسبي ومكونات صنف معياري (BOM)"
        subtitle="اربط المكونات المعيارية بالصنف لحساب التكلفة وهامش الربح تلقائياً"
        icon={<ChefHat className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {products.length > 0 && (
            <div>
              <label className="block font-bold text-[#334155] mb-1">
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
                className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 text-[#0F172A] font-semibold focus:bg-white focus:outline-none focus:border-[#0F172A]"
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
              <label className="block font-bold text-[#334155] mb-1">
                اسم الوجبة / المشروب:
              </label>
              <input
                type="text"
                required
                value={drinkName}
                onChange={(e) => setDrinkName(e.target.value)}
                placeholder="مثال: ساندوتش زنجر سوبر"
                className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 text-[#0F172A] font-semibold focus:bg-white focus:outline-none focus:border-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1">
                سعر البيع للعميل (ج.م):
              </label>
              <input
                type="number"
                required
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 font-mono tabular-nums font-bold text-[#0F172A] focus:bg-white focus:outline-none focus:border-[#0F172A]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0F172A]">مكونات وخامات الوجبة:</span>
              <button
                type="button"
                onClick={handleAddIngredientRow}
                className="px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] hover:bg-[#0F172A] hover:text-white font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>إضافة خامة</span>
              </button>
            </div>

            {ingredientsList.map((ing, index) => (
              <div
                key={index}
                className="space-y-1.5 bg-[#F8FAFC] p-2 rounded-xl border border-[#E5E7EB]"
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
                    className="w-full h-7 rounded-lg bg-white border border-[#E5E7EB] px-2 text-[11px] text-[#475569] font-medium focus:outline-none focus:border-[#0F172A]"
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
                    className="col-span-5 h-8 rounded-lg bg-white border border-[#E5E7EB] px-2 text-[#0F172A] font-medium focus:outline-none focus:border-[#0F172A]"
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
                    className="col-span-2 h-8 rounded-lg bg-white border border-[#E5E7EB] px-1.5 font-mono tabular-nums text-center focus:outline-none focus:border-[#0F172A]"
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
                    className="col-span-2 h-8 rounded-lg bg-white border border-[#E5E7EB] px-1 font-medium focus:outline-none focus:border-[#0F172A]"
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
                    className="col-span-2 h-8 rounded-lg bg-white border border-[#E5E7EB] px-1.5 font-mono tabular-nums font-bold text-rose-700 text-center focus:outline-none focus:border-[#0F172A]"
                  />
                  <div className="col-span-1 text-center">
                    {ingredientsList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveIngredientRow(index)}
                        aria-label="حذف الخامة"
                        className="text-[#94A3B8] hover:text-rose-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#475569] hover:bg-[#F8FAFC] font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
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

