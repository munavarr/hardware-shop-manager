
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { FolderOpen } from 'lucide-react-native';

import ScreenContainer from '@/src/components/layout/ScreenContainer';
import ScreenHeader from '@/src/components/shared/ScreenHeader';
import Input from '@/src/components/ui/Input';
import Button from '@/src/components/ui/Button';
import Card from '@/src/components/ui/Card';

import {
  getCategories,
  saveCategory,
  type Category,
} from '@/src/features/inventory/repositories/masterDataRepository';

import { colors, spacing } from '@/src/theme';

export default function CategoriesScreen() {
  const db = useSQLiteContext();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      setError('');
      setCategories(await getCategories(db));
    } catch (err) {
      console.error(err);
      setError('Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadCategories();
    }, [loadCategories]),
  );

  function startCreate() {
    setEditingId(null);
    setName('');
    setDescription('');
    setError('');
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description ?? '');
    setError('');
  }

  async function handleSave() {
    if (!name.trim()) {
      setError('Enter a category name.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await saveCategory(
        db,
        { name, description },
        editingId ?? undefined,
      );

      startCreate();
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save category.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer>
      <FlatList
        data={categories}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <ScreenHeader
              title="Categories"
              subtitle="Organize your products"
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
                {editingId === null ? 'New category' : 'Edit category'}
              </Text>

              <Input
                label="Category name *"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Plumbing"
                autoCapitalize="words"
              />

              <Input
                label="Description"
                value={description}
                onChangeText={setDescription}
                placeholder="Optional description"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={styles.multiline}
              />

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Button
                title={editingId === null ? 'Create category' : 'Save changes'}
                onPress={handleSave}
                loading={saving}
                disabled={saving}
                fullWidth
              />
            </Card>

            <Text style={styles.sectionTitle}>
              All categories ({categories.length})
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.item}>
            <View style={styles.itemContent}>
              <View style={styles.icon}>
                <FolderOpen size={20} color={colors.primary} />
              </View>

              <View style={styles.itemText}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemDescription}>
                  {item.description || 'No description'}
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
              <FolderOpen size={32} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>No categories yet</Text>
              <Text style={styles.emptyText}>
                Create a category to organize your products.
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
    minHeight: 80,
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
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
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
  },
  itemName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  itemDescription: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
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
});
