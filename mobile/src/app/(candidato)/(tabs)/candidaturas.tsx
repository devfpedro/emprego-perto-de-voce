import React, { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import Chip from '@/components/Chip';
import { ALVO_MINIMO, Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';

const ABAS = ['Todas', 'Em andamento', 'Encerradas'];
const STATUS_ATIVOS = ['enviada', 'em_analise', 'curriculo_visto', 'entrevista'];
const MENSAGEM_VAZIA: Record<string, string> = {
  Todas: 'Você ainda não se candidatou a nenhuma vaga. Explore o mapa!',
  'Em andamento': 'Nenhuma candidatura em andamento.',
  Encerradas: 'Nenhuma candidatura encerrada.',
};

export default function MinhasCandidaturasScreen() {
  const [candidaturas, setCandidaturas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState('Todas');
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const fonteGrande = useWindowDimensions().fontScale >= 1.3;

  function exibirAlerta(titulo: string, mensagem: string) {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.alert(`${titulo}\n\n${mensagem}`);
      }
      return;
    }

    Alert.alert(titulo, mensagem);
  }

  useFocusEffect(useCallback(() => {
      carregarCandidaturas();
    }, []),
  );

  async function carregarCandidaturas() {
    try {
      setLoading(true);
      setErro('');
      const response = await ApiService.get('/candidaturas/minhas');
      setCandidaturas(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
      setErro('Não foi possível carregar suas candidaturas. Verifique sua conexão.');
    } finally {
      setLoading(false);
    }
  }

  const candidaturasFiltradas = candidaturas.filter((item) => {
    if (item.status === 'cancelada') {
      return false;
    }

    if (abaAtiva === 'Em andamento') {
      return STATUS_ATIVOS.includes(item.status);
    }

    if (abaAtiva === 'Encerradas') {
      return ['encerrada', 'rejeitada'].includes(item.status);
    }

    return true;
  });

  function formatarStatus(status: string) {
    switch (status) {
      case 'enviada':
        return { label: 'Enviada', bg: '#e6f4ea', color: '#0b6643' };
      case 'em_analise':
        return { label: 'Em análise', bg: '#fef3c7', color: '#b45309' };
      case 'curriculo_visto':
        return { label: 'Visto', bg: '#e0f2fe', color: '#0369a1' };
      case 'entrevista':
        return { label: 'Entrevista', bg: '#ede9fe', color: '#6d28d9' };
      case 'rejeitada':
        return { label: 'Rejeitada', bg: '#fee2e2', color: '#b91c1c' };
      case 'cancelada':
        return { label: 'Cancelada', bg: '#f1f5f9', color: '#475569' };
      default:
        return { label: 'Encerrada', bg: '#f1f5f9', color: '#475569' };
    }
  }

  async function cancelarCandidatura(candidaturaId: number) {
    if (cancelandoId !== null) return;

    try {
      setCancelandoId(candidaturaId);
      await ApiService.post(`/candidaturas/${candidaturaId}/cancelar`, {});
      setCandidaturas((atuais) => atuais.filter((item) => item.id !== candidaturaId));
      exibirAlerta('Candidatura cancelada', 'Sua candidatura foi cancelada.');
    } catch (error) {
      exibirAlerta(
        'Não foi possível cancelar',
        error instanceof ApiError ? error.message : 'Verifique sua conexão e tente de novo.',
      );
    } finally {
      setCancelandoId(null);
    }
  }

  function confirmarCancelamento(item: any) {
    const tituloVaga = item.vaga?.titulo || item.cargoPretendido || 'esta vaga';
    const mensagem = `Tem certeza de que deseja cancelar sua candidatura para ${tituloVaga}? Esta ação não pode ser desfeita.`;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(mensagem)) {
        void cancelarCandidatura(item.id);
      }
      return;
    }

    Alert.alert(
      'Cancelar candidatura',
      mensagem,
      [
        { text: 'Manter candidatura', style: 'cancel' },
        {
          text: 'Cancelar candidatura',
          style: 'destructive',
          onPress: () => { void cancelarCandidatura(item.id); },
        },
      ],
      { cancelable: true },
    );
  }

// D14: interpreta datas sem horário no fuso local para evitar exibir o dia anterior.
function formatarData(dataStr: string) {
  if (!dataStr) return '';

  try {
    const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataStr);
    const data = partes
      ? new Date(
          Number(partes[1]),
          Number(partes[2]) - 1,
          Number(partes[3]),
        )
      : new Date(dataStr);

    if (Number.isNaN(data.getTime())) return '';

    return `Enviada em ${data.toLocaleDateString('pt-BR')}`;
  } catch {
    return '';
  }
}

  const semDados = erro !== '' && candidaturas.length === 0;
  const semResultados = !loading && !semDados && candidaturasFiltradas.length === 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle} accessibilityRole="header">Minhas candidaturas</Text>
          <Text style={styles.headerSub}>
            {loading
              ? 'Carregando...'
              : semDados
                ? 'Lista indisponível'
                : `${candidaturas.length} ${
                  candidaturas.length === 1
                    ? 'candidatura acompanhada'
                    : 'candidaturas acompanhadas'
                }`}
          </Text>
        </View>

        {/* Quebra linha em fonte grande: nenhuma aba fica fora da tela. */}
        <View style={styles.tabsContainer}>
          {ABAS.map((aba) => (
            <Chip
              key={aba}
              tipo="aba"
              rotulo={aba}
              selecionado={abaAtiva === aba}
              onPress={() => setAbaAtiva(aba)}
            />
          ))}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        <Aviso mensagem={loading ? '' : erro} onAcao={carregarCandidaturas} />

        {loading ? (
          <View
            style={styles.skeletonList}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando candidaturas"
          >
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
          </View>
        ) : semResultados ? (
          <View style={styles.emptyCard} accessibilityLiveRegion="polite">
            <Ionicons
              name="document-text-outline"
              size={32}
              color="#9ca3af"
              style={{ marginBottom: 8 }}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            />
            <Text style={styles.emptyText}>{MENSAGEM_VAZIA[abaAtiva]}</Text>
          </View>
        ) : (
          candidaturasFiltradas.map((item) => {
            const badge = formatarStatus(item.status);
            const tituloVaga =
              item.vaga?.titulo || item.cargoPretendido || 'Vaga';
            const nomeEmpresa = item.empresa || 'Empresa';
            const nomeBairro = item.bairro || '';

            const dataEnvio = formatarData(item.data || item.dataCandidatura);
            const rejeitada = item.status === 'rejeitada';
            const resumo = [
              tituloVaga,
              nomeEmpresa,
              nomeBairro,
              dataEnvio,
              `Status: ${badge.label}`,
              rejeitada ? 'Sua candidatura foi rejeitada pela empresa.' : '',
            ].filter(Boolean).join(', ');

            return (
              <View
                key={item.id}
                style={[styles.candidaturaCard, fonteGrande && styles.cardEmpilhado]}
              >
                <View
                  style={[styles.cardHeader, fonteGrande && styles.cardHeaderEmpilhado]}
                  accessible
                  accessibilityLabel={resumo}
                >
                  {!fonteGrande && (
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText} maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}>
                        {String(nomeEmpresa).slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}

                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{tituloVaga}</Text>
                    <Text style={styles.cardMeta}>
                      {nomeEmpresa} {nomeBairro ? `· ${nomeBairro}` : ''}
                    </Text>
                    <Text style={styles.cardDate}>{dataEnvio}</Text>
                    {rejeitada && (
                      <Text style={styles.rejectedMessage}>
                        Sua candidatura foi rejeitada pela empresa.
                      </Text>
                    )}
                  </View>
                </View>

                <View style={[styles.cardActions, fonteGrande && styles.cardActionsEmpilhado]}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.bg },
                    ]}
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: badge.color },
                      ]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                  {(
                    STATUS_ATIVOS.includes(item.status) ||
                    item.status === 'rejeitada'
                  ) && (
                    <TouchableOpacity
                      style={styles.cancelButton}
                      onPress={() => confirmarCancelamento(item)}
                      disabled={cancelandoId !== null}
                      accessibilityRole="button"
                      accessibilityLabel={`${cancelandoId === item.id ? 'Cancelando' : 'Cancelar'} candidatura para ${tituloVaga}`}
                      accessibilityState={{ disabled: cancelandoId !== null, busy: cancelandoId === item.id }}
                    >
                      <Text style={styles.cancelButtonText}>
                        {cancelandoId === item.id ? 'Cancelando...' : 'Cancelar'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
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
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 4,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerContent: {
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 2,
  },
  headerSub: {
    fontSize: 13,
    color: '#6b7280',
  },
  tabsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 10,
  },
  scroll: {
    flex: 1,
  },
  scrollBody: {
    padding: 20,
    paddingBottom: 28,
  },
  skeletonList: {
    gap: 12,
  },
  skeletonCard: {
    height: 88,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
  },
  emptyCard: {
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
  candidaturaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400e',
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  cardMeta: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  cardDate: {
    fontSize: 11,
    color: Cores.textoSuave,
  },
  rejectedMessage: {
    fontSize: 11,
    color: '#b91c1c',
    marginTop: 2,
  },
  cardEmpilhado: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  cardHeaderEmpilhado: {
    flex: 0,
    marginRight: 0,
  },
  cardActionsEmpilhado: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardActions: {
    alignItems: 'flex-end',
    gap: 8,
  },
  cancelButton: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fff1f2',
  },
  cancelButtonText: {
    color: '#be123c',
    fontSize: 12,
    fontWeight: '600',
  },
});
