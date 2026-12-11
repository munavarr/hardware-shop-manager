import { SQLiteProvider } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { migrateDatabase } from './migrations';

interface DatabaseProviderProps {
  children: ReactNode;
}

export default function DatabaseProvider({
  children,
}: DatabaseProviderProps) {
  return (
    <SQLiteProvider
      databaseName="hardware-shop-manager.db"
      onInit={migrateDatabase}
    >
      {children}
    </SQLiteProvider>
  );
}