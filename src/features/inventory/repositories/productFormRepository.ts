
import type { SQLiteDatabase } from 'expo-sqlite';

export interface ProductFormOption {
  id: number;
  name: string;
  abbreviation?: string;
}

export async function getProductFormOptions(db: SQLiteDatabase) {
  const [units, categories, suppliers] = await Promise.all([
    db.getAllAsync<ProductFormOption>(
      `SELECT id, name, abbreviation
       FROM units
       ORDER BY name COLLATE NOCASE`
    ),
    db.getAllAsync<ProductFormOption>(
      `SELECT id, name
       FROM categories
       ORDER BY name COLLATE NOCASE`
    ),
    db.getAllAsync<ProductFormOption>(
      `SELECT id, name
       FROM suppliers
       ORDER BY name COLLATE NOCASE`
    ),
  ]);

  return { units, categories, suppliers };
}
