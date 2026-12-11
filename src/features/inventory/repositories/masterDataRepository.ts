
import type { SQLiteDatabase } from 'expo-sqlite';

export interface Category {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  outstanding_balance?: number;
}

export interface SaveCategoryInput {
  name: string;
  description?: string | null;
}

export interface SaveSupplierInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
}

function requiredName(name: string) {
  const normalized = name.trim();

  if (!normalized) {
    throw new Error('Name is required.');
  }

  return normalized;
}

export async function getCategories(
  db: SQLiteDatabase,
): Promise<Category[]> {
  return db.getAllAsync<Category>(
    `SELECT id, name, description, created_at, updated_at
     FROM categories
     ORDER BY name COLLATE NOCASE ASC`,
  );
}

export async function saveCategory(
  db: SQLiteDatabase,
  input: SaveCategoryInput,
  categoryId?: number,
): Promise<number> {
  const name = requiredName(input.name);
  const description = input.description?.trim() || null;

  let savedId = categoryId ?? 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const duplicate = await tx.getFirstAsync<{ id: number }>(
      `SELECT id FROM categories
       WHERE name = ? COLLATE NOCASE AND id != ?
       LIMIT 1`,
      name,
      categoryId ?? -1,
    );

    if (duplicate) {
      throw new Error('A category with this name already exists.');
    }

    if (categoryId === undefined) {
      const result = await tx.runAsync(
        `INSERT INTO categories (name, description)
         VALUES (?, ?)`,
        name,
        description,
      );

      savedId = result.lastInsertRowId;
    } else {
      const result = await tx.runAsync(
        `UPDATE categories
         SET name = ?,
             description = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        name,
        description,
        categoryId,
      );

      if (result.changes === 0) {
        throw new Error('Category not found.');
      }
    }
  });

  return savedId;
}

export async function getSuppliers(
  db: SQLiteDatabase,
): Promise<Supplier[]> {
  return db.getAllAsync<Supplier>(
    `SELECT s.id, s.name, s.phone, s.email, s.address, s.notes,
            s.created_at, s.updated_at,
            COALESCE(SUM(p.total_amount - p.paid_amount), 0) AS outstanding_balance
     FROM suppliers s
     LEFT JOIN purchases p ON p.supplier_id = s.id
     GROUP BY s.id
     ORDER BY name COLLATE NOCASE ASC`,
  );
}

export async function saveSupplier(
  db: SQLiteDatabase,
  input: SaveSupplierInput,
  supplierId?: number,
): Promise<number> {
  const name = requiredName(input.name);
  const phone = input.phone?.trim() || null;
  const email = input.email?.trim() || null;
  const address = input.address?.trim() || null;
  const notes = input.notes?.trim() || null;

  let savedId = supplierId ?? 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const duplicate = await tx.getFirstAsync<{ id: number }>(
      `SELECT id FROM suppliers
       WHERE name = ? COLLATE NOCASE AND id != ?
       LIMIT 1`,
      name,
      supplierId ?? -1,
    );

    if (duplicate) {
      throw new Error('A supplier with this name already exists.');
    }

    if (supplierId === undefined) {
      const result = await tx.runAsync(
        `INSERT INTO suppliers (name, phone, email, address, notes)
         VALUES (?, ?, ?, ?, ?)`,
        name,
        phone,
        email,
        address,
        notes,
      );

      savedId = result.lastInsertRowId;
    } else {
      const result = await tx.runAsync(
        `UPDATE suppliers
         SET name = ?,
             phone = ?,
             email = ?,
             address = ?,
             notes = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        name,
        phone,
        email,
        address,
        notes,
        supplierId,
      );

      if (result.changes === 0) {
        throw new Error('Supplier not found.');
      }
    }
  });

  return savedId;
}
