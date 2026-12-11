
export interface Product {
  id: number;
  name: string;
  sku: string | null;
  barcode: string | null;
  category_id: number | null;
  category_name: string | null;
  unit_id: number;
  unit_name: string;
  unit_abbreviation: string;
  default_supplier_id: number | null;
  purchase_price: number;
  selling_price: number;
  current_stock: number;
  reorder_level: number;
  description: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface CreateProductInput {
  name: string;
  sku?: string | null;
  barcode?: string | null;
  categoryId?: number | null;
  unitId: number;
  supplierId?: number | null;
  purchasePrice: number;
  sellingPrice: number;
  openingStock?: number;
  reorderLevel?: number;
  description?: string | null;
}

export interface UpdateProductInput {
  name: string;
  sku?: string | null;
  barcode?: string | null;
  categoryId?: number | null;
  unitId: number;
  supplierId?: number | null;
  purchasePrice: number;
  sellingPrice: number;
  reorderLevel?: number;
  description?: string | null;
}
