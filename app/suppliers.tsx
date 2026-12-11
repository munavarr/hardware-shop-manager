
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Building2, Phone, Mail } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Input from '@/src/components/ui/Input';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';

import {
  getSuppliers,
  saveSupplier,
  type Supplier,
} from '@/src/features/inventory/repositories/masterDataRepository';

import { colors, spacing } from '@/src/theme';

export default function SuppliersScreen() {
  const db = useSQLiteContext();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const loadSuppliers = useCallback(async () => {
    try {
      setError('');
      setSuppliers(await getSuppliers(db));
    } catch (err) {
      console.error(err);
      setError('Unable to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadSuppliers();
    }, [loadSuppliers]),
  );

  function startCreate() {
    setEditingId(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setError('');
  }

  function startEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setName(supplier.name);
    setPhone(supplier.phone ?? '');
    setEmail(supplier.email ?? '');
    setAddress(supplier.address ?? '');
    setNotes(supplier.notes ?? '');
    setError('');
  }

  async function handleSave() {
    if (!name.trim()) {
      setError('Enter a supplier name.');
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await saveSupplier(
        db,
        { name, phone, email, address, notes },
        editingId ?? undefined,
      );

      startCreate();
      await loadSuppliers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save supplier.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer>
      <FlatList
        data={suppliers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <ScreenHeader
              title="Suppliers"
              subtitle="Manage your product suppliers"
              rightElement={
                <Button
                  title={editingId === null ? 'Add' : 'Cancel'}
                  variant="outline"
                  onPress={startCreate}
                />
              }
            />

            <Card style={styles.form}>
              <Text style={styles.formTitle}>
                {editingId === null ? 'New supplier' : 'Edit supplier'}
              </Text>

              <Input
                label="Supplier name *"
                value={name}
                onChangeText={setName}
                placeholder="Enter supplier or company name"
                autoCapitalize="words"
              />

              <Input
                label="Phone number"
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter phone number"
                keyboardType="phone-pad"
              />

              <Input
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="supplier@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Input
                label="Address"
                value={address}
                onChangeText={setAddress}
                placeholder="Supplier address"
                multiline
                textAlignVertical="top"
                style={styles.multiline}
              />

              <Input
                label="Notes"
                value={notes}
                onChangeText={setNotes}
                placeholder="Additional information"
                multiline
                textAlignVertical="top"
                style={styles.multiline}
              />

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Button
                title={editingId === null ? 'Create supplier' : 'Save changes'}
                onPress={handleSave}
                loading={saving}
                disabled={saving}
                fullWidth
              />
            </Card>

            <Text style={styles.sectionTitle}>
              All suppliers ({suppliers.length})
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.item}>
            <View style={styles.itemTop}>
              <View style={styles.icon}>
                <Building2 size={20} color={colors.primary} />
              </View>

              <View style={styles.itemText}>
                <Text style={styles.itemName}>{item.name}</Text>
                {!!item.phone && (
                  <View style={styles.detail}>
                    <Phone size={13} color={colors.textSecondary} />
                    <Text style={styles.detailText}>{item.phone}</Text>
                  </View>
                )}
                {!!item.email && (
                  <View style={styles.detail}>
                    <Mail size={13} color={colors.textSecondary} />
                    <Text style={styles.detailText}>{item.email}</Text>
                  </View>
                )}
                {!!item.address && (
                  <Text style={styles.address}>{item.address}</Text>
                )}
                <Text style={[styles.address, item.outstanding_balance ? styles.balance : undefined]}>
                  Outstanding: ₹{((item.outstanding_balance ?? 0) / 100).toFixed(2)}
                </Text>
              </View>

              <Button
                title="Edit"
                variant="outline"
                onPress={() => startEdit(item)}
              />
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <Building2 size={32} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>No suppliers yet</Text>
              <Text style={styles.emptyText}>
                Add your suppliers to connect them with products.
              </Text>
            </View>
          )
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  form: {
    gap: spacing.md,
  },
  formTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  multiline: {
    minHeight: 75,
    paddingTop: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  item: {
    marginBottom: spacing.sm,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
    gap: 5,
  },
  itemName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  address: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
  },
  balance: {
    color: colors.danger,
    fontWeight: '700',
  },
});
