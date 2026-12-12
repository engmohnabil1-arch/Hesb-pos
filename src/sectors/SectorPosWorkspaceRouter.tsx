import React from 'react';
import type {
  BusinessActivityMode,
  CafeTable,
  Currency,
  Dialect,
  Product,
  UserRole,
} from '../types';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../components/pos/screens/ProductTileGrid';

declare const __HESBA_BUILD_SECTOR__: string | null | undefined;

const ElectricalPosWorkspaceLazy = React.lazy(() =>
  import('./electrical_hardware/ElectricalPosWorkspace').then((m) => ({
    default: m.ElectricalPosWorkspace,
  }))
);

const PatisseriePosWorkspaceLazy = React.lazy(() =>
  import('./patisserie_sweets/PatisseriePosWorkspace').then((m) => ({
    default: m.PatisseriePosWorkspace,
  }))
);

const GymPosWorkspaceLazy = React.lazy(() =>
  import('./gym_fitness/GymPosWorkspace').then((m) => ({
    default: m.GymPosWorkspace,
  }))
);

const SupermarketPosWorkspaceLazy = React.lazy(() =>
  import('./supermarket/SupermarketPosWorkspace').then((m) => ({
    default: m.SupermarketPosWorkspace,
  }))
);

const ProducePosWorkspaceLazy = React.lazy(() =>
  import('./produce_market/ProducePosWorkspace').then((m) => ({
    default: m.ProducePosWorkspace,
  }))
);

const BakeryPosWorkspaceLazy = React.lazy(() =>
  import('./coffee_mill_only/BakeryPosWorkspace').then((m) => ({
    default: m.BakeryPosWorkspace,
  }))
);

const RestaurantPosWorkspaceLazy = React.lazy(() =>
  import('./restaurant_cafe/RestaurantPosWorkspace').then((m) => ({
    default: m.RestaurantPosWorkspace,
  }))
);

const CafePosWorkspaceLazy = React.lazy(() =>
  import('./cafe_only/CafePosWorkspace').then((m) => ({
    default: m.CafePosWorkspace,
  }))
);

const FashionPosWorkspaceLazy = React.lazy(() =>
  import('./retail_fashion/FashionPosWorkspace').then((m) => ({
    default: m.FashionPosWorkspace,
  }))
);

const PerfumeryPosWorkspaceLazy = React.lazy(() =>
  import('./perfumery/PerfumeryPosWorkspace').then((m) => ({
    default: m.PerfumeryPosWorkspace,
  }))
);

const BookstorePosWorkspaceLazy = React.lazy(() =>
  import('./bookstore_stationary/BookstorePosWorkspace').then((m) => ({
    default: m.BookstorePosWorkspace,
  }))
);

const SalonPosWorkspaceLazy = React.lazy(() =>
  import('./beauty_salon/SalonPosWorkspace').then((m) => ({
    default: m.SalonPosWorkspace,
  }))
);

const GeneralCommercialPosWorkspaceLazy = React.lazy(() =>
  import('./general_commercial/GeneralCommercialPosWorkspace').then((m) => ({
    default: m.GeneralCommercialPosWorkspace,
  }))
);

export interface SectorPosWorkspaceRouterProps {
  businessType: BusinessActivityMode;
  storeName: string;
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product, customQty?: number) => void;
  onAddProductWithOptions: (
    product: Product,
    customQty?: number,
    options?: {
      selectedSize?: string;
      selectedColor?: string;
      notes?: string;
      appliedUnitPrice?: number;
    }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  userRole: UserRole;
  canViewProfits: boolean;
  canViewCustomerDatabase: boolean;
  isTouchLayout: boolean;
  tables: CafeTable[];
  selectedTableId: string;
  onSelectTableId: (tableId: string) => void;
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
  onApplyBakeryHappyHourDiscount: (discPct: number) => void;
}

const WorkspaceLoadingFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex flex-1 items-center justify-center text-xs font-bold text-muted-foreground">
    {label}
  </div>
);

export const SectorPosWorkspaceRouter: React.FC<SectorPosWorkspaceRouterProps> = (props) => {
  const buildPinned =
    typeof __HESBA_BUILD_SECTOR__ === 'string' && __HESBA_BUILD_SECTOR__.length > 0
      ? (__HESBA_BUILD_SECTOR__ as BusinessActivityMode)
      : null;
  const activeSector = buildPinned || props.businessType;

  if (activeSector === 'electrical_hardware') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز مساحة بيع الأدوات الكهربائية…" />}
      >
        <ElectricalPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          userRole={props.userRole}
          isTouchLayout={props.isTouchLayout}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'patisserie_sweets') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير الحلواني والميزان…" />}
      >
        <PatisseriePosWorkspaceLazy
          storeName={props.storeName}
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          salonGenderMode={props.salonGenderMode}
          userRole={props.userRole}
          canViewProfits={props.canViewProfits}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
          onApplyBakeryHappyHourDiscount={props.onApplyBakeryHappyHourDiscount}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'gym_fitness') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز شاشة استقبال الجيم والاشتراكات…" />}
      >
        <GymPosWorkspaceLazy
          storeName={props.storeName}
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          salonGenderMode={props.salonGenderMode}
          userRole={props.userRole}
          canViewCustomerDatabase={props.canViewCustomerDatabase}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'supermarket') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير السوبر ماركت والباركود…" />}
      >
        <SupermarketPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'produce_market') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز ميزان الخضار والفاكهة…" />}
      >
        <ProducePosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
          isOutOfStock={props.isOutOfStock}
          userRole={props.userRole}
          salonGenderMode={props.salonGenderMode}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'coffee_mill_only') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير المخبوزات والفرن…" />}
      >
        <BakeryPosWorkspaceLazy
          storeName={props.storeName}
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
          salonGenderMode={props.salonGenderMode}
          userRole={props.userRole}
          canViewProfits={props.canViewProfits}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
          onApplyBakeryHappyHourDiscount={props.onApplyBakeryHappyHourDiscount}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'restaurant_cafe') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير المطعم والطاولات…" />}
      >
        <RestaurantPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
          tables={props.tables}
          selectedTableId={props.selectedTableId}
          onSelectTableId={props.onSelectTableId}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'cafe_only') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاونتر الكافيه والمحمصة…" />}
      >
        <CafePosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'retail_fashion') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز مصفوفة المقاس واللون…" />}
      >
        <FashionPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'perfumery') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز معمل تركيب العطور والعود…" />}
      >
        <PerfumeryPosWorkspaceLazy
          storeName={props.storeName}
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          salonGenderMode={props.salonGenderMode}
          userRole={props.userRole}
          canViewCustomerDatabase={props.canViewCustomerDatabase}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'bookstore_stationary') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير المكتبة وحاسبة التصوير…" />}
      >
        <BookstorePosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          userRole={props.userRole}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'beauty_salon') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز صالة الحجز والكراسي والعمولات…" />}
      >
        <SalonPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          isOutOfStock={props.isOutOfStock}
          salonGenderMode={props.salonGenderMode}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  if (activeSector === 'general_commercial') {
    return (
      <React.Suspense
        fallback={<WorkspaceLoadingFallback label="جارٍ تجهيز كاشير النشاط التجاري والجملة…" />}
      >
        <GeneralCommercialPosWorkspaceLazy
          products={props.products}
          categories={props.categories}
          favorites={props.favorites}
          onToggleFavorite={props.onToggleFavorite}
          bestSellerIds={props.bestSellerIds}
          currency={props.currency}
          dialect={props.dialect}
          selectedCategoryId={props.selectedCategoryId}
          onSelectCategory={props.onSelectCategory}
          onActivateProduct={props.onActivateProduct}
          onAddProductWithOptions={props.onAddProductWithOptions}
          isOutOfStock={props.isOutOfStock}
          onAddQuickItemToCart={props.onAddQuickItemToCart}
        />
      </React.Suspense>
    );
  }

  return (
    <ProductTileGrid
      showSearch={false}
      favorites={props.favorites}
      onToggleFavorite={props.onToggleFavorite}
      bestSellerIds={props.bestSellerIds}
      products={props.products}
      categories={props.categories}
      currency={props.currency}
      dialect={props.dialect}
      selectedCategoryId={props.selectedCategoryId}
      onSelectCategory={props.onSelectCategory}
      onActivateProduct={props.onActivateProduct}
      isOutOfStock={props.isOutOfStock}
    />
  );
};
