import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { UserRound } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Input from '@/src/components/ui/Input';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';
import { getCustomers, saveCustomer, type Customer } from '@/src/features/customers/repositories/customerRepository';
import { colors, spacing } from '@/src/theme';

export default function CustomersScreen() {
  const db = useSQLiteContext();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [editingId, setEditingId] = useState<number | undefined>();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCustomers = useCallback(async () => {
    try {
      setError('');
      setCustomers(await getCustomers(db));
    } catch {
      setError('Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    loadCustomers();
  }, [loadCustomers]));

  function resetForm() {
    setEditingId(undefined);
    setName('');
    setPhone('');
    setEmail('');
    setNotes('');
    setError('');
  }

  function editCustomer(customer: Customer) {
    setEditingId(customer.id);
    setName(customer.name);
    setPhone(customer.phone ?? '');
    setEmail(customer.email ?? '');
    setNotes(customer.notes ?? '');
    setError('');
  }

  async function handleSave() {
    if (!name.trim()) {
      setError('Enter a customer name.');
      return;
    }
    setSaving(true);
    try {
      await saveCustomer(db, { name, phone, email, notes }, editingId);
      resetForm();
      await loadCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer>
      <FlatList
        data={customers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<View><ScreenHeader title="Customers" subtitle="Manage customer contacts and balances" /><Card style={styles.form}><Text style={styles.formTitle}>{editingId ? 'Edit customer' : 'New customer'}</Text><Input label="Name *" value={name} onChangeText={setName} placeholder="Customer name" /><Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone number" /><Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="customer@example.com" /><Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional notes" multiline /><Text style={styles.error}>{error}</Text><View style={styles.formActions}><Button title={editingId ? 'Save changes' : 'Add customer'} loading={saving} disabled={saving} onPress={handleSave} /><Button title="Clear" variant="outline" onPress={resetForm} /></View></Card><Text style={styles.sectionTitle}>All customers ({customers.length})</Text></View>}
        renderItem={({ item }) => <Card style={styles.card}><View style={styles.row}><View style={styles.icon}><UserRound size={19} color={colors.primary} /></View><View style={styles.main}><Text style={styles.customer}>{item.name}</Text>{item.phone ? <Text style={styles.meta}>{item.phone}</Text> : null}{item.email ? <Text style={styles.meta}>{item.email}</Text> : null}<Text style={[styles.meta, item.outstanding_balance ? styles.balance : undefined]}>Outstanding: ₹{((item.outstanding_balance ?? 0) / 100).toFixed(2)}</Text></View><Button title="Edit" variant="outline" onPress={() => editCustomer(item)} /></View></Card>}
        ListEmptyComponent={loading ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  form: { gap: spacing.md },
  formTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  formActions: { flexDirection: 'row', gap: spacing.sm },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: spacing.md },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 4 },
  customer: { color: colors.text, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.textSecondary, fontSize: 12 },
  error: { color: colors.danger, fontSize: 12, minHeight: 16 },
  balance: { color: colors.danger, fontWeight: '700' },
});
