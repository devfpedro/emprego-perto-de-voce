import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import { rotuloDe } from '@/constants/rotulos';
import { ALVO_MINIMO, Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';
import { formatarMoeda } from '@/utils/salario';

export default function DetalhesVagaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();

  const [vaga, setVaga] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [candidatado, setCandidatado] = useState(false);
  const [erroCarga, setErroCarga] = useState('');
  const [erroEnvio, setErroEnvio] = useState('');

  const carregarDetalhesVaga = useCallback(async () => {
    try {
      setLoading(true);
      setCandidatado(false);
      setErroCarga('');
      setErroEnvio('');
      const response = await ApiService.get(`/vagas/${id}`);
      setVaga(response.data);
      const minhaCandidatura = response.data?.minhaCandidatura;
      setCandidatado(Boolean(minhaCandidatura && minhaCandidatura.status !== 'cancelada'));
    } catch (error) {
      console.error(error);
      setErroCarga('Não foi possível carregar a vaga. Verifique sua conexão.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (id) {
        void carregarDetalhesVaga();
      }
    }, [carregarDetalhesVaga, id]),
  );

  async function handleCandidatar() {
    try {
      setEnviando(true);
      setErroEnvio('');
      const response = await ApiService.post(`/vagas/${id}/candidaturas`, {});
      setVaga((atual: any) => atual ? {
        ...atual,
        minhaCandidatura: { id: response.data.id, status: response.data.status },
      } : atual);
      setCandidatado(true);
    } catch (error) {
      console.error(error);
      setErroEnvio(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível enviar sua candidatura. Verifique sua conexão e tente de novo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  function exibirAlerta(titulo: string, mensagem: string) {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.alert(`${titulo}\n\n${mensagem}`);
      }
      return;
    }

    Alert.alert(titulo, mensagem);
  }

  async function cancelarCandidatura() {
    const candidaturaId = vaga?.minhaCandidatura?.id;
    if (!candidaturaId || cancelando) return;

    try {
      setCancelando(true);
      await ApiService.post(`/candidaturas/${candidaturaId}/cancelar`, {});
      setVaga((atual: any) => atual ? { ...atual, minhaCandidatura: null } : atual);
      setCandidatado(false);
      exibirAlerta('Candidatura cancelada', 'Sua candidatura foi cancelada.');
    } catch (error) {
      exibirAlerta(
        'Não foi possível cancelar',
        error instanceof ApiError ? error.message : 'Verifique sua conexão e tente de novo.',
      );
    } finally {
      setCancelando(false);
    }
  }

  function confirmarCancelamento() {
    const mensagem = `Tem certeza de que deseja cancelar sua candidatura para ${vaga?.titulo || 'esta vaga'}? Esta ação não pode ser desfeita.`;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(mensagem)) {
        void cancelarCandidatura();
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
          onPress: () => { void cancelarCandidatura(); },
        },
      ],
      { cancelable: true },
    );
  }

  const nomeBairro = typeof vaga?.bairro === 'object' ? vaga?.bairro?.nome : vaga?.bairro;
  const nomeEmpresa = typeof vaga?.empresa === 'object' ? vaga?.empresa?.nome : vaga?.empresaNome;

  const area = rotuloDe(vaga?.area);
  const contrato = rotuloDe(vaga?.contrato || vaga?.tipo_contrato);
  const regime = rotuloDe(vaga?.regime);
  const turno = rotuloDe(vaga?.turno);
  const statusCandidatura = vaga?.minhaCandidatura?.status || 'enviada';
  const candidaturaEnviada = statusCandidatura === 'enviada';

  const detalhes = [
    { rotulo: 'Salário', valor: vaga?.salario != null ? formatarMoeda(vaga.salario) : 'A combinar' },
    { rotulo: 'Regime', valor: regime || 'Presencial' },
    { rotulo: 'Turno', valor: turno || 'A combinar' },
    { rotulo: 'Status', valor: rotuloDe(vaga?.status) || 'Aberta' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerRow}>
        <BotaoIcone icone="arrow-back" rotulo="Voltar" onPress={() => router.back()} style={styles.backButton} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <Aviso mensagem={loading ? '' : erroCarga} onAcao={carregarDetalhesVaga} />

        {loading ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Carregando vaga">
            <View style={styles.skeletonTitle} />
            <View style={styles.skeletonSub} />
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCardLarge} />
          </View>
        ) : vaga ? (
          <>
            <Text style={styles.tituloVaga} accessibilityRole="header">{vaga.titulo}</Text>

            <View
              style={styles.empresaLinkBox}
              accessible
              accessibilityLabel={`Empresa ${nomeEmpresa}, ${nomeBairro}`}
            >
              <View style={styles.avatarBox}>
                <Text style={styles.avatarText} maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}>
                  {vaga.empresaIniciais || nomeEmpresa?.slice(0, 2).toUpperCase() || 'EP'}
                </Text>
              </View>
              <View style={styles.empresaInfo}>
                <Text style={styles.empresaName}>{nomeEmpresa}</Text>
                <Text style={styles.empresaMeta}>
                  {nomeBairro} {vaga.empresaDistancia ? `· ${vaga.empresaDistancia}` : ''}
                </Text>
              </View>
            </View>

            <View style={styles.chipsRow}>
              {[area, contrato, regime, turno].filter(Boolean).map((texto, indice) => (
                <View key={`${texto}-${indice}`} style={styles.chip}>
                  <Text style={styles.chipText}>{texto}</Text>
                </View>
              ))}
            </View>

            <View style={styles.detalhesCard}>
              {detalhes.map((item) => (
                <View
                  key={item.rotulo}
                  style={styles.detalheRow}
                  accessible
                  accessibilityLabel={`${item.rotulo}: ${item.valor}`}
                >
                  <Text style={styles.detalheLabel}>{item.rotulo}</Text>
                  <Text style={[styles.detalheValue, item.rotulo === 'Status' && styles.statusAtivo]}>
                    {item.valor}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle} accessibilityRole="header">Descrição</Text>
            <Text style={styles.sectionText}>{vaga.descricao}</Text>

            {vaga.requisitos ? (
              <>
                <Text style={styles.sectionTitle} accessibilityRole="header">Requisitos</Text>
                <Text style={styles.sectionText}>{vaga.requisitos}</Text>
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {!loading && vaga && (
        <View style={styles.footer}>
          <Aviso mensagem={erroEnvio} style={styles.avisoRodape} />
          {candidatado ? (
            <>
              <View style={[styles.statusBadgeEnviada, !candidaturaEnviada && styles.statusBadgeNeutro]}>
                <Text style={[styles.statusBadgeText, !candidaturaEnviada && styles.statusBadgeTextNeutro]}>
                  {rotuloDe(statusCandidatura)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={confirmarCancelamento}
                disabled={cancelando}
                accessibilityRole="button"
                accessibilityState={{ disabled: cancelando, busy: cancelando }}
              >
                <Text style={styles.cancelButtonText}>
                  {cancelando ? 'Cancelando...' : 'Cancelar candidatura'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.minhasCandidaturasButton}
                onPress={() => router.push('/(candidato)/candidaturas' as any)}
                accessibilityRole="button"
              >
                <Text style={styles.minhasCandidaturasButtonText}>Ver em Minhas Candidaturas</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.applyButton, enviando && styles.applyButtonDisabled]}
              onPress={handleCandidatar}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel={enviando ? 'Enviando candidatura' : 'Candidatar-me a esta vaga'}
              accessibilityState={{ disabled: enviando, busy: enviando }}
            >
              {enviando ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.applyButtonText}>Candidatar-me a esta vaga</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    flexDirection: 'row',
  },
  backButton: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  scroll: {
    flex: 1,
  },
  avisoRodape: {
    marginBottom: 8,
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  tituloVaga: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 12,
  },
  empresaLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    minHeight: ALVO_MINIMO,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400e',
  },
  empresaInfo: {
    flex: 1,
  },
  empresaName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  empresaMeta: {
    fontSize: 12,
    color: '#6b7280',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    backgroundColor: '#e6f4ea',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0b6643',
  },
  detalhesCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  detalheRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexWrap: 'wrap',
    gap: 8,
  },
  detalheLabel: {
    fontSize: 13,
    color: '#6b7280',
  },
  detalheValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  statusAtivo: {
    color: '#0b6643',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  sectionText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 22,
    marginBottom: 20,
  },
  footer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  applyButton: {
    backgroundColor: '#0b6643',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyButtonDisabled: {
    opacity: 0.8,
  },
  applyButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusBadgeEnviada: {
    alignSelf: 'flex-start',
    backgroundColor: '#e6f4ea',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0b6643',
  },
  statusBadgeNeutro: {
    backgroundColor: '#f1f5f9',
  },
  statusBadgeTextNeutro: {
    color: Cores.textoSecundario,
  },
  cancelButton: {
    backgroundColor: '#fef2f2',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  cancelButtonText: {
    color: '#b91c1c',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  minhasCandidaturasButton: {
    backgroundColor: 'transparent',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  minhasCandidaturasButtonText: {
    color: '#0b6643',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  skeletonTitle: {
    height: 26,
    width: '70%',
    backgroundColor: '#e2e8f0',
    borderRadius: 6,
    marginBottom: 16,
  },
  skeletonSub: {
    height: 40,
    width: '50%',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    marginBottom: 20,
  },
  skeletonCard: {
    height: 150,
    backgroundColor: '#e2e8f0',
    borderRadius: 16,
    marginBottom: 24,
  },
  skeletonCardLarge: {
    height: 120,
    backgroundColor: '#e2e8f0',
    borderRadius: 16,
  },
});