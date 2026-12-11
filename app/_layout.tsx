import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import DatabaseProvider from '@/src/database/DatabaseProvider';

export {
  ErrorBoundary,
} from 'expo-router';

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="add-product"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="categories"
          options={{
            presentation: 'card',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="suppliers"
          options={{
            presentation: 'card',
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="stock-adjustment"
          options={{ title: 'Stock Adjustment' }}
        />
        <Stack.Screen
          name="stock-history"
          options={{
            title: 'Stock Movement History',
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="low-stock"
          options={{
            title: 'Low Stock',
            headerShown: false,
          }}
        />
      </Stack>

    </DatabaseProvider>
  );
}