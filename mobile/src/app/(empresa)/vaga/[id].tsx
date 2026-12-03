import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo from '@/components/Campo';
import { GrupoChips } from '@/components/Chip';
import { useFocoNoErro } from '@/hooks/use-foco-erro';
import { ALVO_MINIMO } from '@/constants/theme';

const AREAS = [
  { label: 'Alimentação', value: 'alimentacao' },
  { label: 'Comércio', value: 'comercio' },
  { label: 'Saúde', value: 'saude' },
  { label: 'Serviços gerais', value: 'servicos_gerais' },
  { label: 'Educação', value: 'educacao' },
];

const CONTRATOS = [
  { label: 'CLT', value: 'clt' },
  { label: 'Meio período', value: 'meio_periodo' },
  { label: 'Temporário', value: 'temporario' },
  { label: 'Estágio', value: 'estagio' },
];

const REGIMES = [
  { label: 'Presencial', value: 'presencial' },
  { label: 'Híbrido', value: 'hibrido' },
  { label: 'Remoto', value: 'remoto' },
];

const TURNOS = [
  { label: 'Integral', value: 'integral' },
  { label: 'Manhã', value: 'manha' },
  { label: 'Tarde', value: 'tarde' },
  { label: 'Noturno', value: 'noturno' },
];

const STATUS_VAGA = [
  { label: 'Aberta', value: 'aberta' },
  { label: 'Pausada', value: 'pausada' },
  { label: 'Encerrada', value: 'encerrada' },
];

function formatarSalario(valor: number | string) {
  const numero = Number(valor);

  if (!Number.isFinite(numero) || numero <= 0) {
    return '';
  }

  return numero.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function converterSalario(valor: string) {
  if (!valor.trim()) {
    return null;
  }

  const valorLimpo = valor.trim();

  let numero: number;

  if (valorLimpo.includes(',')) {
    numero = Number(
      valorLimpo.replace(/\./g, '').replace(',', '.')
    );
  } else {
    numero = Number(valorLimpo);
  }

  return Number.isFinite(numero) && numero > 0
    ? numero
    : null;
}

export default function EditarVagaScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [requisitos, setRequisitos] = useState('');
  const [area, setArea] = useState('alimentacao');
  const [contrato, setContrato] = useState('clt');
  const [regime, setRegime] = useState('presencial');
  const [turno, setTurno] = useState('manha');
  const [salario, setSalario] = useState('');
  const [status, setStatus] = useState('aberta');

  const [localidades, setLocalidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [bairroId, setBairroId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingSalvar, setLoadingSalvar] = useState(false);
  const [erro, setErro] = useState('');
  const [erroCarga, setErroCarga] = useState('');
  const [erroCampo, setErroCampo] = useState<{ campo: string; mensagem: string } | null>(null);
  const { rolagem, medir, registrar, irPara } = useFocoNoErro();

  useEffect(() => {
    carregarDadosIniciais();
  }, [id]);

  async function carregarDadosIniciais() {
    try {
      setLoading(true);
      setErro('');
      setErroCarga('');

      const [resLoc, resVaga] = await Promise.all([
        ApiService.get('/localidades'),
        ApiService.get(`/vagas/${id}`),
      ]);

      const locais = Array.isArray(resLoc.data)
        ? resLoc.data
        : [];

      setLocalidades(locais);

      const vaga = resVaga.data;

      if (!vaga) {
        setErroCarga('Vaga não encontrada.');
        return;
      }

      setTitulo(vaga.titulo || '');
      setDescricao(vaga.descricao || '');
      setRequisitos(vaga.requisitos || '');
      setArea(vaga.area || 'alimentacao');
      setContrato(vaga.contrato || 'clt');
      setRegime(vaga.regime || 'presencial');
      setTurno(vaga.turno || 'manha');
      setSalario(formatarSalario(vaga.salario));
      setStatus(vaga.status || 'aberta');

      const bairroEncontrado = locais
        .flatMap((cidade: any) =>
          (cidade.bairros || []).map((bairro: any) => ({
            ...bairro,
            cidadeId: cidade.id,
          }))
        )
        .find((bairro: any) => bairro.id === vaga.bairroId);

      const cidadeSelecionada =
        vaga.cidadeId ||
        bairroEncontrado?.cidadeId ||
        locais[0]?.id ||
        null;

      setCidadeId(cidadeSelecionada);

      setBairroId(
        vaga.bairroId ||
        locais.find(
          (cidade: any) => cidade.id === cidadeSelecionada
        )?.bairros?.[0]?.id ||
        null
      );
    } catch (e: any) {
      console.error('Erro ao carregar vaga:', e);
      setErroCarga(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível carregar a vaga. Verifique sua conexão.',
      );
    } finally {
      setLoading(false);
    }
  }

  const cidadeAtual = localidades.find(
    (cidade) => cidade.id === cidadeId
  );

  const bairrosDisponiveis = cidadeAtual?.bairros || [];

  function escolherCidade(id: number) {
    setCidadeId(id);
    const cidade = localidades.find((c) => c.id === id);
    setBairroId(cidade?.bairros?.[0]?.id ?? null);
    limparErro('bairro');
  }

  function limparErro(campo: string) {
    setErroCampo((atual) => (atual?.campo === campo ? null : atual));
  }

  /** Mostra o erro junto do campo e leva o foco até ele. */
  function falhar(campo: string, mensagem: string) {
    setErroCampo({ campo, mensagem });
    irPara(campo);
  }

  const erroDe = (campo: string) =>
    erroCampo?.campo === campo ? erroCampo.mensagem : undefined;

  async function handleSalvar() {
    setErro('');
    setErroCampo(null);

    if (titulo.trim().length < 5) {
      falhar('titulo', 'O título deve possuir pelo menos 5 caracteres.');
      return;
    }

    if (descricao.trim().length < 20) {
      falhar('descricao', 'A descrição deve possuir pelo menos 20 caracteres.');
      return;
    }

    if (!requisitos.trim()) {
      falhar('requisitos', 'Informe os requisitos da vaga.');
      return;
    }

    if (!bairroId) {
      falhar('bairro', 'Selecione um bairro para a vaga.');
      return;
    }

    if (salario.trim() && converterSalario(salario) === null) {
      falhar('salario', 'Informe um salário válido, maior que zero.');
      return;
    }

    try {
      setLoadingSalvar(true);

      const payload = {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        requisitos: requisitos.trim(),
        area,
        contrato,
        regime,
        turno,
        bairroId,
        salario: converterSalario(salario),
        status,
      };

      await ApiService.put(`/vagas/${id}`, payload);

      router.back();
      Alert.alert('Alterações salvas', 'A vaga foi atualizada.');
    } catch (err: any) {
      console.error('Erro ao atualizar vaga:', err);

      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar as alterações. Verifique sua conexão e tente de novo.'
      );
    } finally {
      setLoadingSalvar(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View
          style={styles.loadingContainer}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Carregando vaga"
        >
          <ActivityIndicator size="large" color="#0b6643" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardContainer}
      >
        <View style={styles.header}>
          <BotaoIcone icone="arrow-back" rotulo="Voltar" onPress={() => router.back()} style={styles.backButton} />

          <Text style={styles.headerTitle} accessibilityRole="header">Editar vaga</Text>
        </View>

        <ScrollView
          ref={rolagem}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Aviso mensagem={erroCarga} onAcao={carregarDadosIniciais} />

          <View onLayout={medir('titulo')}>
            <Campo
              ref={registrar('titulo')}
              rotulo="Título"
              erro={erroDe('titulo')}
              placeholder="Ex.: Atendente de balcão"
              value={titulo}
              onChangeText={(valor) => {
                setTitulo(valor);
                limparErro('titulo');
              }}
            />
          </View>

          <View onLayout={medir('descricao')}>
            <Campo
              ref={registrar('descricao')}
              rotulo="Descrição"
              erro={erroDe('descricao')}
              placeholder="Descreva as atividades da vaga"
              value={descricao}
              onChangeText={(valor) => {
                setDescricao(valor);
                limparErro('descricao');
              }}
              multiline
            />
          </View>

          <View onLayout={medir('requisitos')}>
            <Campo
              ref={registrar('requisitos')}
              rotulo="Requisitos"
              erro={erroDe('requisitos')}
              placeholder="Liste os requisitos"
              value={requisitos}
              onChangeText={(valor) => {
                setRequisitos(valor);
                limparErro('requisitos');
              }}
              multiline
            />
          </View>

          <GrupoChips rotulo="Área" opcoes={AREAS} valor={area} onChange={setArea} />

          <GrupoChips rotulo="Contrato" opcoes={CONTRATOS} valor={contrato} onChange={setContrato} />

          <GrupoChips rotulo="Regime" opcoes={REGIMES} valor={regime} onChange={setRegime} />

          <GrupoChips rotulo="Turno" opcoes={TURNOS} valor={turno} onChange={setTurno} />

          <GrupoChips
            rotulo="Cidade"
            opcoes={localidades.map((loc) => ({ label: loc.nome, value: loc.id }))}
            valor={cidadeId}
            onChange={escolherCidade}
          />

          <View onLayout={medir('bairro')}>
            <GrupoChips
              rotulo="Bairro"
              erro={erroDe('bairro')}
              opcoes={bairrosDisponiveis.map((b: any) => ({ label: b.nome, value: b.id }))}
              valor={bairroId}
              onChange={(id: number) => {
                setBairroId(id);
                limparErro('bairro');
              }}
            />
          </View>

          <View onLayout={medir('salario')}>
            <Campo
              ref={registrar('salario')}
              rotulo="Salário (R$, opcional)"
              erro={erroDe('salario')}
              placeholder="Ex.: 1.500,00"
              value={salario}
              onChangeText={(valor) => {
                setSalario(valor);
                limparErro('salario');
              }}
              keyboardType="decimal-pad"
            />
          </View>

          <GrupoChips rotulo="Status da vaga" opcoes={STATUS_VAGA} valor={status} onChange={setStatus} />

          <Aviso mensagem={erro} />

          <TouchableOpacity
            style={[
              styles.submitButton,
              loadingSalvar && styles.submitButtonDisabled,
            ]}
            onPress={handleSalvar}
            disabled={loadingSalvar}
            accessibilityRole="button"
            accessibilityLabel={loadingSalvar ? 'Salvando alterações' : 'Salvar alterações'}
            accessibilityState={{ disabled: loadingSalvar, busy: loadingSalvar }}
          >
            {loadingSalvar ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>
                Salvar alterações
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardContainer: {
    flex: 1,
    width: '100%',
  },
  header: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    backgroundColor: '#f8fafc',
    flexShrink: 0,
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  scrollView: {
    flex: 1,
    width: '100%',
  },
  scrollBody: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  submitButton: {
    width: '100%',
    minHeight: ALVO_MINIMO,
    paddingVertical: 12,
    backgroundColor: '#0b6643',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.8,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
