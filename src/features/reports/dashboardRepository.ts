import type { SQLiteDatabase } from 'expo-sqlite';

export interface DashboardSale {
  id: number;
  customer_name: string;
  sale_date: string;
  total_amount: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
  status: 'completed' | 'cancelled';
}

export interface DashboardPurchase {
  id: number;
  supplier_name: string;
  purchase_date: string;
  total_amount: number;
  payment_status: 'unpaid' | 'partial' | 'paid';
}

export interface DashboardLowStockProduct {
  id: number;
  name: string;
  current_stock: number;
  reorder_level: number;
  unit_abbreviation: string;
}

export interface DashboardData {
  todaySales: number;
  todayPurchases: number;
  todayProfit: number;
  inventoryValue: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  outstandingCustomerBalance: number;
  outstandingSupplierBalance: number;
  recentSales: DashboardSale[];
  recentPurchases: DashboardPurchase[];
  lowStockAlerts: DashboardLowStockProduct[];
}

export async function getDashboardData(
  db: SQLiteDatabase,
): Promise<DashboardData> {
  const [financials, inventory, recentSales, recentPurchases, lowStockAlerts] =
    await Promise.all([
      db.getFirstAsync<{
        today_sales: number;
        today_purchases: number;
        today_profit: number;
        outstanding_customer_balance: number;
        outstanding_supplier_balance: number;
      }>(
        `SELECT
          COALESCE((
            SELECT SUM(total_amount)
            FROM sales
            WHERE status = 'completed'
              AND date(sale_date, 'localtime') = date('now', 'localtime')
          ), 0) AS today_sales,
          COALESCE((
            SELECT SUM(total_amount)
            FROM purchases
            WHERE date(purchase_date, 'localtime') = date('now', 'localtime')
          ), 0) AS today_purchases,
          COALESCE((
            SELECT SUM(total_amount)
            FROM sales
            WHERE status = 'completed'
              AND date(sale_date, 'localtime') = date('now', 'localtime')
          ), 0) - COALESCE((
            SELECT SUM(ROUND(si.quantity * si.cost_price))
            FROM sale_items si
            INNER JOIN sales s ON s.id = si.sale_id
            WHERE s.status = 'completed'
              AND date(s.sale_date, 'localtime') = date('now', 'localtime')
          ), 0) AS today_profit,
          COALESCE((
            SELECT SUM(total_amount - paid_amount)
            FROM sales
            WHERE status = 'completed'
              AND total_amount > paid_amount
          ), 0) AS outstanding_customer_balance,
          COALESCE((
            SELECT SUM(total_amount - paid_amount)
            FROM purchases
            WHERE total_amount > paid_amount
          ), 0) AS outstanding_supplier_balance`,
      ),
      db.getFirstAsync<{
        total_products: number;
        inventory_value: number;
        low_stock_products: number;
        out_of_stock_products: number;
      }>(
        `SELECT
          COUNT(*) AS total_products,
          COALESCE(SUM(ROUND(current_stock * purchase_price)), 0) AS inventory_value,
          COALESCE(SUM(
            CASE WHEN reorder_level > 0 AND current_stock <= reorder_level THEN 1 ELSE 0 END
          ), 0) AS low_stock_products,
          COALESCE(SUM(CASE WHEN current_stock <= 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_products
         FROM products
         WHERE is_active = 1`,
      ),
      db.getAllAsync<DashboardSale>(
        `SELECT id, customer_name, sale_date, total_amount, payment_status, status
         FROM sales
         ORDER BY sale_date DESC, id DESC
         LIMIT 5`,
      ),
      db.getAllAsync<DashboardPurchase>(
        `SELECT p.id, s.name AS supplier_name, p.purchase_date,
                p.total_amount, p.payment_status
         FROM purchases p
         INNER JOIN suppliers s ON s.id = p.supplier_id
         ORDER BY p.purchase_date DESC, p.id DESC
         LIMIT 5`,
      ),
      db.getAllAsync<DashboardLowStockProduct>(
        `SELECT products.id, products.name, products.current_stock,
                products.reorder_level, units.abbreviation AS unit_abbreviation
         FROM products
         INNER JOIN units ON units.id = products.unit_id
         WHERE products.is_active = 1
           AND products.reorder_level > 0
           AND products.current_stock <= products.reorder_level
         ORDER BY products.current_stock ASC, products.name COLLATE NOCASE ASC
         LIMIT 5`,
      ),
    ]);

  return {
    todaySales: financials?.today_sales ?? 0,
    todayPurchases: financials?.today_purchases ?? 0,
    todayProfit: financials?.today_profit ?? 0,
    inventoryValue: inventory?.inventory_value ?? 0,
    totalProducts: inventory?.total_products ?? 0,
    lowStockProducts: inventory?.low_stock_products ?? 0,
    outOfStockProducts: inventory?.out_of_stock_products ?? 0,
    outstandingCustomerBalance: financials?.outstanding_customer_balance ?? 0,
    outstandingSupplierBalance: financials?.outstanding_supplier_balance ?? 0,
    recentSales,
    recentPurchases,
    lowStockAlerts,
  };
}
