import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';

export default function EmpresaTabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Cores.primaria,
        tabBarInactiveTintColor: Cores.textoSuave,
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 5),
          paddingTop: 5,
        },
        // Rótulo próprio para limitar a escala só na barra, que tem altura fixa.
        tabBarLabel: ({ color, children }) => (
          <Text style={[styles.rotulo, { color }]} numberOfLines={1} maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}>
            {children}
          </Text>
        ),
      }}
    >
      <Tabs.Screen
        name="vagas"
        options={{
          title: 'Vagas',
          tabBarAccessibilityLabel: 'Vagas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="briefcase-outline"
              size={size}
              color={color as string}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="candidatos"
        options={{
          title: 'Candidatos',
          tabBarAccessibilityLabel: 'Candidatos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="people-outline"
              size={size}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  rotulo: {
    fontSize: 11,
    fontWeight: '500',
  },
});
