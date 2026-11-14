import React, { useState } from 'react';
import {
  ChefHat,
  Plus,
  Layers,
  TrendingUp,
  Check,
  X,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { BOMRecipe, Product, Currency, Dialect } from '../types';
import { formatCurrency } from '../utils/formatters';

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
    { name: string; amount: string; unit: string; cost: string }[]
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

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
            <ChefHat className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              تكاليف الريسبي والتصنيع المعياري (BOM Costing)
            </h3>
            <p className="text-xs text-slate-500">
              حساب تكلفة مكونات كل وجبة أو مشروب بدقة ومزامنة التكلفة المعيارية مع أصناف المنيو
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenNewRecipe}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة ريسبي جديد</span>
        </button>
      </div>

      {syncedBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{syncedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {recipes.map((rec) => {
          const matchedProduct = products.find(
            (p) =>
              p.nameEg === rec.productName ||
              p.nameAr === rec.productName ||
              p.nameEg.includes(rec.productName)
          );

          return (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      {rec.productName}
                    </h4>
                    <span className="text-[11px] font-medium text-slate-500">
                      سعر البيع:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {formatCurrency(rec.sellingPrice, currency, dialect)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-mono tabular-nums font-semibold text-emerald-800">
                      <TrendingUp className="h-3 w-3" />
                      ربح {rec.profitMargin}%
                    </span>
                    {onDeleteRecipe && (
                      <button
                        type="button"
                        onClick={() => onDeleteRecipe(rec.id)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
                        title="حذف الريسبي"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5 pb-1">
                    <Layers className="h-3.5 w-3.5 text-slate-700" />
                    <span>المكونات المعيارية للوحدة ({rec.ingredients.length})</span>
                  </div>
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {rec.ingredients.map((ing, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between py-1.5 text-xs"
                      >
                        <span className="font-medium text-slate-800">
                          {ing.name}{' '}
                          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                            ({ing.amount} {ing.unit})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(ing.cost, currency, dialect)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">إجمالي التكلفة المباشرة</span>
                  <span className="font-mono tabular-nums font-bold text-sm text-rose-700">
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
                    className="w-full py-2 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تسجيل ريسبي ومكونات صنف معياري"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-xs space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                تسجيل ريسبي ومكونات صنف معياري (BOM)
              </h3>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {products.length > 0 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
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
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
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
                  <label className="block font-semibold text-slate-700 mb-1">
                    اسم الوجبة / المشروب:
                  </label>
                  <input
                    type="text"
                    required
                    value={drinkName}
                    onChange={(e) => setDrinkName(e.target.value)}
                    placeholder="مثال: ساندوتش زنجر سوبر"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سعر البيع للعميل (ج.م):
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">مكونات وخامات الوجبة:</span>
                  <button
                    type="button"
                    onClick={handleAddIngredientRow}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-900 hover:text-white font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>إضافة خامة</span>
                  </button>
                </div>

                {ingredientsList.map((ing, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-12 gap-1.5 items-center bg-slate-50 p-2 rounded-lg border border-slate-200"
                  >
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
                      className="col-span-5 rounded-md bg-white border border-slate-200 p-1.5 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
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
                      className="col-span-2 rounded-md bg-white border border-slate-200 p-1.5 font-mono tabular-nums text-center focus:outline-none focus:border-slate-900"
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
                      className="col-span-2 rounded-md bg-white border border-slate-200 p-1.5 font-medium focus:outline-none focus:border-slate-900"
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
                      className="col-span-2 rounded-md bg-white border border-slate-200 p-1.5 font-mono tabular-nums font-bold text-rose-700 text-center focus:outline-none focus:border-slate-900"
                    />
                    <div className="col-span-1 text-center">
                      {ingredientsList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredientRow(index)}
                          className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Check className="h-4 w-4" />
                  <span>حفظ الريسبي وتحديث التكلفة</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
