
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthService, ApiError } from '../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo from '@/components/Campo';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const campoEmail = useRef<React.ComponentRef<typeof TextInput>>(null);
  const campoSenha = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [activeTab, setActiveTab] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erroEmail, setErroEmail] = useState(false);
  const [erroSenha, setErroSenha] = useState(false);
  const [erroGeral, setErroGeral] = useState('');

  async function handleLogin() {
    setErroEmail(false);
    setErroSenha(false);
    setErroGeral('');

    let hasError = false;

    if (!email.trim() || !email.includes('@')) {
      setErroEmail(true);
      hasError = true;
    }

    if (!senha.trim()) {
      setErroSenha(true);
      hasError = true;
    }

    if (hasError) {
      const emailInvalido = !email.trim() || !email.includes('@');
      (emailInvalido ? campoEmail : campoSenha).current?.focus();
      return;
    }

    setLoading(true);

    try {
      const response = await AuthService.login(email.trim(), senha);
      const { token, perfil, usuario } = response.data;

      await AsyncStorage.setItem('@emprego_token', token);
      await AsyncStorage.setItem('@emprego_perfil', perfil);
      await AsyncStorage.setItem('@emprego_user_data', JSON.stringify(usuario));

      if (perfil === 'empresa') {
        router.replace('/(empresa)/(tabs)/vagas');
      } else {
        router.replace('/(candidato)/(tabs)/mapa');
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErroGeral(error.message);
      } else {
        setErroGeral('Não foi possível conectar ao servidor. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleTabSwitch(tab: 'entrar' | 'criar') {
    setActiveTab(tab);

    if (tab === 'criar') {
      router.push('/(auth)/cadastro-candidato');
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerContainer}>
        <View style={styles.brandBadge} importantForAccessibility="no-hide-descendants">
          <Ionicons name="location-outline" size={20} color="#0b6643" />
        </View>
        <Text style={styles.brandSub}>Emprego Perto de Você</Text>
        <Text style={styles.title} accessibilityRole="header">Vagas perto de onde você mora.</Text>
        <Text style={styles.subtitle}>
          Encontre empresas da sua região com vagas abertas, direto no mapa.
        </Text>
      </View>

      <View style={[styles.cardContainer, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.segmentContainer}>
          {(['entrar', 'criar'] as const).map((aba) => (
            <TouchableOpacity
              key={aba}
              style={[styles.segmentButton, activeTab === aba && styles.segmentActive]}
              onPress={() => handleTabSwitch(aba)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === aba }}
            >
              <Text style={[styles.segmentText, activeTab === aba && styles.segmentTextActive]}>
                {aba === 'entrar' ? 'Entrar' : 'Criar conta'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Campo
          ref={campoEmail}
          rotulo="E-mail"
          erro={erroEmail ? 'Informe um e-mail válido.' : undefined}
          placeholder="voce@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => campoSenha.current?.focus()}
          value={email}
          onChangeText={setEmail}
        />

        <Campo
          ref={campoSenha}
          rotulo="Senha"
          erro={erroSenha ? 'Informe sua senha.' : undefined}
          placeholder="Sua senha"
          secureTextEntry={!mostrarSenha}
          value={senha}
          onChangeText={setSenha}
          acessorio={
            <BotaoIcone
              icone={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
              rotulo={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
              cor={Cores.textoSuave}
              onPress={() => setMostrarSenha(!mostrarSenha)}
            />
          }
        />

        <Aviso mensagem={erroGeral} />

        <TouchableOpacity
          style={[styles.submitButton, loading && styles.submitButtonLoading]}
          onPress={handleLogin}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={loading ? 'Entrando' : 'Entrar'}
          accessibilityState={{ disabled: loading, busy: loading }}
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#ffffff" />
              <Text style={styles.submitButtonText}>Entrar</Text>
            </View>
          ) : (
            <Text style={styles.submitButtonText}>Entrar</Text>
          )}
        </TouchableOpacity>

        <View style={styles.privacyBox}>
          <Ionicons
            name="lock-closed-outline"
            size={18}
            color="#0b6643"
            style={styles.privacyIcon}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          />
          <Text style={styles.privacyText}>
            Seu endereço nunca é exibido. Usamos só a região aproximada para mostrar vagas.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#0b6643' },
  headerContainer: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 40, backgroundColor: '#0b6643' },
  brandBadge: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  brandSub: { color: '#ffffff', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '800', color: '#ffffff', marginBottom: 12, lineHeight: 34 },
  subtitle: { fontSize: 14, color: '#e5e7eb', lineHeight: 20 },
  cardContainer: { flex: 1, backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, minHeight: 500 },
  segmentContainer: { flexDirection: 'row', backgroundColor: '#f3f4f6', borderRadius: 12, padding: 4, marginBottom: 24 },
  segmentButton: { flex: 1, minHeight: ALVO_MINIMO, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  segmentActive: { backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
  segmentText: { fontSize: 14, color: Cores.textoSuave, fontWeight: '600' },
  segmentTextActive: { color: '#111827' },
  submitButton: { backgroundColor: '#0b6643', minHeight: ALVO_MINIMO, paddingVertical: 10, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submitButtonLoading: { opacity: 0.9 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  privacyBox: { flexDirection: 'row', backgroundColor: '#e6f4ea', padding: 16, borderRadius: 12, alignItems: 'center' },
  privacyIcon: { marginRight: 12 },
  privacyText: { flex: 1, fontSize: 12, color: '#0b6643', lineHeight: 18 },
});
