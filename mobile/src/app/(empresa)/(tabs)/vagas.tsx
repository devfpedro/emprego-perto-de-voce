import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import { rotuloDe } from '@/constants/rotulos';
import { ALVO_MINIMO, Cores } from '@/constants/theme';
import { formatarMoeda } from '@/utils/salario';

export default function VagasScreen() {
  const router = useRouter();
  const [vagas, setVagas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState('');
  const [erroSair, setErroSair] = useState('');
  const fonteGrande = useWindowDimensions().fontScale >= 1.3;

  useFocusEffect(
    useCallback(() => {
      carregarVagasEmpresa();
    }, [])
  );

  async function carregarVagasEmpresa() {
    try {
      setLoading(true);
      setErro('');

      const response = await ApiService.get('/empresa/vagas');

      setVagas(
        Array.isArray(response.data?.itens)
          ? response.data.itens
          : []
      );
    } catch (error) {
      console.error('Erro ao carregar vagas:', error);
      setErro('Não foi possível carregar suas vagas. Verifique sua conexão.');
    } finally {
      setLoading(false);
    }
  }

  async function sairDaConta() {
    if (saindo) return;

    setSaindo(true);
    setErroSair('');
    try {
      await AsyncStorage.multiRemove([
        '@emprego_token',
        '@emprego_perfil',
        '@emprego_user_data',
      ]);
      router.replace('/(auth)/login' as any);
    } catch (error) {
      console.error('Erro ao sair da conta:', error);
      setErroSair('Não foi possível sair da conta. Tente de novo.');
      setSaindo(false);
    }
  }

  function formatarStatus(status: string) {
    switch (status) {
      case 'aberta':
        return {
          label: 'Aberta',
          bg: '#e6f4ea',
          color: '#0b6643',
        };

      case 'pausada':
        return {
          label: 'Pausada',
          bg: '#fef3c7',
          color: '#b45309',
        };

      case 'encerrada':
        return {
          label: 'Encerrada',
          bg: '#f1f5f9',
          color: '#475569',
        };

      case 'cancelada':
        return {
          label: 'Cancelada',
          bg: '#fee2e2',
          color: '#b91c1c',
        };

      default:
        return {
          label: status,
          bg: '#f1f5f9',
          color: '#64748b',
        };
    }
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top']}
    >
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.title} accessibilityRole="header">
            Painel de Vagas da Empresa
          </Text>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={sairDaConta}
            disabled={saindo}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
            accessibilityState={{ disabled: saindo, busy: saindo }}
          >
            {saindo ? (
              <ActivityIndicator size="small" color="#64748b" />
            ) : (
              <>
                <Ionicons
                  name="log-out-outline"
                  size={18}
                  color="#64748b"
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                />
                <Text style={styles.logoutButtonText}>Sair</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() =>
            router.push('/(empresa)/publicar-vaga' as any)
          }
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Nova vaga"
        >
          <Ionicons
            name="add"
            size={20}
            color="#ffffff"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          />

          <Text style={styles.addButtonText}>
            Nova Vaga
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        <Aviso mensagem={erroSair} />
        <Aviso mensagem={loading ? '' : erro} onAcao={carregarVagasEmpresa} />

        {loading ? (
          <View style={styles.centered} accessible accessibilityRole="progressbar" accessibilityLabel="Carregando vagas">
            <ActivityIndicator
              size="large"
              color="#0b6643"
            />
          </View>
        ) : vagas.length === 0 ? (erro ? null : (
          <View style={styles.emptyCard}>
            <Ionicons
              name="briefcase-outline"
              size={36}
              color="#9ca3af"
              style={{ marginBottom: 8 }}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            />

            <Text style={styles.emptyText}>
              Nenhuma vaga cadastrada pela sua empresa ainda.
            </Text>
          </View>
        )) : (
          vagas.map((vaga) => {
            const statusInfo = formatarStatus(vaga.status);
            const meta = [
              rotuloDe(vaga.contrato),
              rotuloDe(vaga.turno),
              vaga.salario != null ? formatarMoeda(vaga.salario) : 'A combinar',
            ].filter(Boolean);

            return (
              <TouchableOpacity
                key={vaga.id}
                style={[styles.vagaCard, fonteGrande && styles.vagaCardEmpilhado]}
                accessibilityRole="button"
                accessibilityLabel={`${vaga.titulo}, ${meta.join(', ')}, Status: ${statusInfo.label}`}
                accessibilityHint="Abre a edição da vaga"
                onPress={() =>
                  router.push(`/(empresa)/vaga/${vaga.id}` as any)
                }
                activeOpacity={0.7}
              >
                <View style={[styles.vagaInfo, fonteGrande && styles.vagaInfoEmpilhado]}>
                  <Text style={styles.vagaTitle} numberOfLines={fonteGrande ? undefined : 2}>
                    {vaga.titulo}
                  </Text>

                  <Text style={styles.vagaMeta} numberOfLines={fonteGrande ? undefined : 2}>
                    {meta.join(' · ')}
                  </Text>
                </View>

                <View style={styles.cardRight}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: statusInfo.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: statusInfo.color },
                      ]}
                    >
                      {statusInfo.label}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#9ca3af"
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#f8fafc',
  },
  header: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    flexShrink: 1,
  },
  logoutButton: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: '#ffffff',
  },
  logoutButtonText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  addButton: {
    alignSelf: 'flex-start',
    minHeight: ALVO_MINIMO,
    backgroundColor: '#0b6643',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 4,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  centered: {
    marginTop: 40,
    alignItems: 'center',
  },
  emptyCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  vagaCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  vagaCardEmpilhado: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
  },
  vagaInfoEmpilhado: {
    flex: 0,
    marginRight: 0,
  },
  vagaInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  vagaTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
    flexShrink: 1,
  },
  vagaMeta: {
    fontSize: 12,
    color: '#6b7280',
    lineHeight: 17,
    flexShrink: 1,
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
});
