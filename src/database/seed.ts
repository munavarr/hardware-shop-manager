
import type { SQLiteDatabase } from 'expo-sqlite';

const defaultUnits = [
  { name: 'Piece', abbreviation: 'pcs' },
  { name: 'Kilogram', abbreviation: 'kg' },
  { name: 'Gram', abbreviation: 'g' },
  { name: 'Meter', abbreviation: 'm' },
  { name: 'Centimeter', abbreviation: 'cm' },
  { name: 'Liter', abbreviation: 'L' },
  { name: 'Milliliter', abbreviation: 'ml' },
  { name: 'Box', abbreviation: 'box' },
  { name: 'Packet', abbreviation: 'pkt' },
  { name: 'Roll', abbreviation: 'roll' },
  { name: 'Feet', abbreviation: 'ft' },
  { name: 'Square Feet', abbreviation: 'sqft' },
];

export async function seedDatabase(db: SQLiteDatabase) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const unit of defaultUnits) {
      await tx.runAsync(
        `INSERT OR IGNORE INTO units (name, abbreviation)
         VALUES (?, ?)`,
        unit.name,
        unit.abbreviation
      );
    }
  });
}
