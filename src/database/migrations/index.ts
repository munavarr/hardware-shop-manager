import type { SQLiteDatabase } from 'expo-sqlite';
import { up as initialMigration } from './001_initial';
import { up as coreInventoryMigration } from './002_core_inventory';
import { seedDatabase } from '../seed';
import { up as purchasesMigration } from './003_purchases';
import { up as salesMigration } from './004_sales';

const migrations = [
  {
    version: 1,
    up: initialMigration,
  },
  {
    version: 2,
    up: coreInventoryMigration,
  },
  {
    version: 3,
    up: purchasesMigration,
  },
  {
    version: 4,
    up: salesMigration,
  },
];

export async function migrateDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const result = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );

  const currentVersion = result?.user_version ?? 0;

  const latestVersion = migrations[migrations.length - 1]?.version ?? 0;

  if (currentVersion > latestVersion) {
    throw new Error(
      `Database schema version ${currentVersion} is newer than this app supports.`
    );
  }

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      await db.withExclusiveTransactionAsync(async (transaction) => {
        await migration.up(transaction);

        await transaction.execAsync(
          `PRAGMA user_version = ${migration.version};`
        );
      });
    }
  }
  await seedDatabase(db);
}
