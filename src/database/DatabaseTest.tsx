
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

const requiredTables = [
  'categories',
  'units',
  'suppliers',
  'customers',
  'products',
  'stock_movements',
  'purchases',
  'purchase_items',
  'purchase_payments',
  'sales',
  'sale_items',
  'sale_payments',
];

export default function DatabaseTest() {
  const db = useSQLiteContext();
  const [status, setStatus] = useState('Checking database...');

  useEffect(() => {
    async function checkDatabase() {
      try {
        const version = await db.getFirstAsync<{
          user_version: number;
        }>('PRAGMA user_version');

        const tables = await db.getAllAsync<{ name: string }>(
          `SELECT name FROM sqlite_master
           WHERE type = 'table'`
        );

        const existingTables = tables.map((table) => table.name);

        const missingTables = requiredTables.filter(
          (table) => !existingTables.includes(table)
        );

        if (version?.user_version !== 4 || missingTables.length > 0) {
          setStatus(
            `Migration verification failed. Missing: ${missingTables.join(', ')}`
          );
          return;
        }

        setStatus('SQLite version 4 initialized successfully');
      } catch (error) {
        setStatus(`Database error: ${String(error)}`);
      }
    }

    checkDatabase();
  }, [db]);

  return (
    <View style={{ padding: 16 }}>
      <Text>{status}</Text>
    </View>
  );
}
