import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { colors, spacing } from '@/src/theme';

interface SearchBarProps {
  placeholder?: string;
  onChangeText: (value: string) => void;
}

export default function SearchBar({
  placeholder = 'Search products...',
  onChangeText,
}: SearchBarProps) {
  const [value, setValue] = useState('');

  function handleChange(text: string) {
    setValue(text);
    onChangeText(text);
  }

  function clearSearch() {
    handleChange('');
  }

  return (
    <View style={styles.container}>
      <Search size={19} color={colors.textSecondary} />

      <TextInput
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
        returnKeyType="search"
      />

      {value.length > 0 && (
        <Pressable onPress={clearSearch} hitSlop={8}>
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },
});