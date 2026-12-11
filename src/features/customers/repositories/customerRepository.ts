import type { SQLiteDatabase } from 'expo-sqlite';

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  outstanding_balance?: number;
  created_at: string;
  updated_at: string;
}

export interface SaveCustomerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
}

function normalizeName(value: string): string {
  const name = value.trim();
  if (!name) throw new Error('Customer name is required.');
  return name;
}

export async function getCustomers(db: SQLiteDatabase): Promise<Customer[]> {
  return db.getAllAsync<Customer>(
    `SELECT c.id, c.name, c.phone, c.email, c.address, c.notes,
            c.created_at, c.updated_at,
            COALESCE(SUM(
              CASE WHEN s.status = 'completed'
                THEN s.total_amount - s.paid_amount
                ELSE 0
              END
            ), 0) AS outstanding_balance
     FROM customers c
     LEFT JOIN sales s ON s.customer_id = c.id
     GROUP BY c.id
     ORDER BY name COLLATE NOCASE ASC`,
  );
}

export async function saveCustomer(
  db: SQLiteDatabase,
  input: SaveCustomerInput,
  customerId?: number,
): Promise<number> {
  const name = normalizeName(input.name);
  const phone = input.phone?.trim() || null;
  const email = input.email?.trim() || null;
  const address = input.address?.trim() || null;
  const notes = input.notes?.trim() || null;

  let savedId = customerId ?? 0;

  await db.withExclusiveTransactionAsync(async (tx) => {
    if (customerId === undefined) {
      const result = await tx.runAsync(
        `INSERT INTO customers (name, phone, email, address, notes)
         VALUES (?, ?, ?, ?, ?)`,
        name,
        phone,
        email,
        address,
        notes,
      );
      savedId = result.lastInsertRowId;
      return;
    }

    const result = await tx.runAsync(
      `UPDATE customers
       SET name = ?, phone = ?, email = ?, address = ?, notes = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      name,
      phone,
      email,
      address,
      notes,
      customerId,
    );

    if (result.changes === 0) throw new Error('Customer not found.');
  });

  return savedId;
}
