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
import { useRouter } from 'expo-router';
import { ApiError, ApiService } from '../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo from '@/components/Campo';
import { GrupoChips } from '@/components/Chip';
import { useFocoNoErro } from '@/hooks/use-foco-erro';
import { ALVO_MINIMO } from '@/constants/theme';
import { converterSalario } from '@/utils/salario';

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

export default function PublicarVagaScreen() {
  const router = useRouter();

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [requisitos, setRequisitos] = useState('');
  const [area, setArea] = useState('alimentacao');
  const [contrato, setContrato] = useState('clt');
  const [regime, setRegime] = useState('presencial');
  const [turno, setTurno] = useState('manha');
  const [salario, setSalario] = useState('');

  const [localidades, setLocalidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [bairroId, setBairroId] = useState<number | null>(null);

  const [loadingEnvio, setLoadingEnvio] = useState(false);
  const [erro, setErro] = useState('');
  const [erroLocalidades, setErroLocalidades] = useState('');
  const [erroCampo, setErroCampo] = useState<{ campo: string; mensagem: string } | null>(null);
  const { rolagem, medir, registrar, irPara } = useFocoNoErro();

  useEffect(() => {
    carregarLocalidades();
  }, []);

  async function carregarLocalidades() {
    try {
      setErroLocalidades('');
      const response = await ApiService.get('/localidades');
      const data = response.data;

      if (Array.isArray(data) && data.length > 0) {
        setLocalidades(data);
        setCidadeId(data[0].id);

        if (data[0].bairros && data[0].bairros.length > 0) {
          setBairroId(data[0].bairros[0].id);
        }
      }
    } catch (e) {
      console.error('Erro ao carregar localidades:', e);
      setErroLocalidades('Não foi possível carregar cidades e bairros. Verifique sua conexão.');
    }
  }

  const cidadeAtual = localidades.find((c) => c.id === cidadeId);
  const bairrosDisponiveis = cidadeAtual?.bairros || [];

  function escolherCidade(id: number) {
    // Tocar na cidade já marcada não pode trocar o bairro escolhido.
    if (id === cidadeId) return;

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

  async function handlePublicar() {
    setErro('');
    setErroCampo(null);

    if (!titulo.trim()) {
      falhar('titulo', 'Informe o título da vaga.');
      return;
    }

    if (titulo.trim().length < 5) {
      falhar('titulo', 'O título deve conter no mínimo 5 caracteres.');
      return;
    }

    if (!descricao.trim()) {
      falhar('descricao', 'Descreva as atividades da vaga.');
      return;
    }

    if (descricao.trim().length < 20) {
      falhar('descricao', 'A descrição deve conter no mínimo 20 caracteres.');
      return;
    }

    if (!requisitos.trim()) {
      falhar('requisitos', 'Liste os requisitos da vaga.');
      return;
    }

    if (bairroId === null) {
      falhar('bairro', 'Selecione um bairro para a vaga.');
      return;
    }

    if (salario.trim() && converterSalario(salario) === null) {
      falhar('salario', 'Informe um salário válido, maior que zero.');
      return;
    }

    try {
      setLoadingEnvio(true);

      const payload = {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        requisitos: requisitos.trim(),
        area: area.toLowerCase(),
        contrato: contrato.toLowerCase(),
        regime: regime.toLowerCase(),
        turno: turno.toLowerCase(),
        bairroId,
        salario: converterSalario(salario),
      };

      console.log('Payload da vaga:', payload);

      await ApiService.post('/vagas', payload);

      router.back();
      Alert.alert('Vaga publicada', 'Sua vaga foi publicada.');
    } catch (err: any) {
      console.error('Erro ao publicar vaga:', err);

      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível publicar a vaga. Verifique sua conexão e tente de novo.'
      );
    } finally {
      setLoadingEnvio(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardContainer}
      >
        <View style={styles.header}>
          <BotaoIcone icone="arrow-back" rotulo="Voltar" onPress={() => router.back()} style={styles.backButton} />

          <Text style={styles.headerTitle} accessibilityRole="header">Publicar vaga</Text>
        </View>

        <ScrollView
          ref={rolagem}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Aviso mensagem={erroLocalidades} onAcao={carregarLocalidades} />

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
              placeholder="Ex.: 1500,00"
              value={salario}
              onChangeText={(valor) => {
                setSalario(valor);
                limparErro('salario');
              }}
              keyboardType="numeric"
            />
          </View>

          <Aviso mensagem={erro} />

          <TouchableOpacity
            style={[
              styles.submitButton,
              loadingEnvio && styles.submitButtonDisabled,
            ]}
            onPress={handlePublicar}
            disabled={loadingEnvio}
            accessibilityRole="button"
            accessibilityLabel={loadingEnvio ? 'Publicando vaga' : 'Publicar Vaga'}
            accessibilityState={{ disabled: loadingEnvio, busy: loadingEnvio }}
          >
            {loadingEnvio ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>Publicar Vaga</Text>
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
  errorText: {
    fontSize: 11,
    color: '#ef4444',
    marginTop: 4,
    fontWeight: '500',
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
