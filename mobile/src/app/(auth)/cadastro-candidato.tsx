import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiService, AuthService, ApiError } from '../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo, { Seletor } from '@/components/Campo';
import { ALVO_MINIMO, Cores } from '@/constants/theme';
import { useFocoNoErro } from '@/hooks/use-foco-erro';

const AREAS = [
  { label: 'Alimentação', value: 'alimentacao' },
  { label: 'Comércio', value: 'comercio' },
  { label: 'Saúde', value: 'saude' },
  { label: 'Serviços Gerais', value: 'servicos_gerais' },
  { label: 'Educação', value: 'educacao' },
];

type Bairro = {
  id: number;
  nome: string;
  latitude: number;
  longitude: number;
};

type Cidade = {
  id: number;
  nome: string;
  bairros: Bairro[];
};

type Erros = Partial<
  Record<'nome' | 'email' | 'telefone' | 'area' | 'cidade' | 'bairro' | 'senha' | 'confirmacao', string>
>;

export default function CadastroCandidatoScreen() {
  const router = useRouter();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [areaInteresse, setAreaInteresse] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacaoSenha, setMostrarConfirmacaoSenha] = useState(false);

  const [localidades, setLocalidades] = useState<Cidade[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [bairroId, setBairroId] = useState<number | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [tipoSelecao, setTipoSelecao] = useState<'area' | 'cidade' | 'bairro'>('area');

  const [loading, setLoading] = useState(false);
  const [loadingLocalidades, setLoadingLocalidades] = useState(true);
  const [erro, setErro] = useState('');
  const [erroLocalidades, setErroLocalidades] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const { rolagem, medir, registrar, irPara } = useFocoNoErro();

  useEffect(() => {
    carregarLocalidades();
  }, []);

  async function carregarLocalidades() {
    try {
      setLoadingLocalidades(true);
      setErroLocalidades('');
      const response = await ApiService.get('/localidades');

      if (Array.isArray(response.data)) {
        setLocalidades(response.data);

        if (response.data.length > 0) {
          const primeiraCidade = response.data[0];

          setCidadeId(primeiraCidade.id);
          setBairroId(primeiraCidade.bairros?.[0]?.id ?? null);
        }
      }
    } catch {
      setErroLocalidades('Não foi possível carregar as cidades e bairros.');
    } finally {
      setLoadingLocalidades(false);
    }
  }

  const cidadeAtual = localidades.find((cidade) => cidade.id === cidadeId);
  const bairrosDisponiveis = cidadeAtual?.bairros ?? [];

  const areaSelecionada = AREAS.find(
    (area) => area.value === areaInteresse
  )?.label;

  const cidadeSelecionada = cidadeAtual?.nome;

  const bairroSelecionado = bairrosDisponiveis.find(
    (bairro) => bairro.id === bairroId
  )?.nome;

  function abrirSelecao(tipo: 'area' | 'cidade' | 'bairro') {
    setTipoSelecao(tipo);
    setModalAberto(true);
  }

  function selecionarOpcao(valor: any) {
    if (tipoSelecao === 'area') {
      setAreaInteresse(valor);
    }

    if (tipoSelecao === 'cidade') {
      const cidade = localidades.find((item) => item.id === valor);

      setCidadeId(valor);
      setBairroId(cidade?.bairros?.[0]?.id ?? null);
    }

    if (tipoSelecao === 'bairro') {
      setBairroId(valor);
    }

    setModalAberto(false);
  }

  function obterOpcoes() {
    if (tipoSelecao === 'area') {
      return AREAS.map((item) => ({
        label: item.label,
        value: item.value,
      }));
    }

    if (tipoSelecao === 'cidade') {
      return localidades.map((item) => ({
        label: item.nome,
        value: item.id,
      }));
    }

    return bairrosDisponiveis.map((item) => ({
      label: item.nome,
      value: item.id,
    }));
  }

  async function handleCadastro() {
    setErro('');

    const novos: Erros = {};

    if (nome.trim().length < 3) {
      novos.nome = 'Informe seu nome completo.';
    }

    if (!email.trim() || !email.includes('@')) {
      novos.email = 'Informe um e-mail válido.';
    }

    if (telefone.replace(/\D/g, '').length < 10) {
      novos.telefone = 'Informe um telefone com DDD.';
    }

    if (!areaInteresse) {
      novos.area = 'Selecione sua área de interesse.';
    }

    if (!cidadeId || !bairroId) {
      novos[!cidadeId ? 'cidade' : 'bairro'] = 'Selecione sua cidade e seu bairro.';
    }

    if (senha.length < 8) {
      novos.senha = 'A senha deve ter no mínimo 8 caracteres.';
    }

    if (senha !== confirmarSenha) {
      novos.confirmacao = 'As senhas não coincidem.';
    }

    setErros(novos);

    const [primeiro] = Object.keys(novos);
    if (primeiro) {
      irPara(primeiro);
      return;
    }

    try {
      setLoading(true);

      const payload = {
        perfil: 'candidato',
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        senha,
        telefone: telefone.replace(/\D/g, ''),
        whatsapp: whatsapp.replace(/\D/g, '') || null,
        areaInteresse,
        cidadeId,
        bairroId,
      };

      await ApiService.post('/auth/cadastro', payload);

      const response = await AuthService.login(
        email.trim().toLowerCase(),
        senha
      );

      const { token, perfil, usuario } = response.data;

      await AsyncStorage.setItem('@emprego_token', token);
      await AsyncStorage.setItem('@emprego_perfil', perfil);
      await AsyncStorage.setItem(
        '@emprego_user_data',
        JSON.stringify(usuario)
      );

      router.replace('/(candidato)/mapa' as any);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErros({ email: 'Este e-mail já está em uso' });
        irPara('email');
      } else if (error instanceof ApiError) {
        setErro(error.message);
      } else {
        setErro('Não foi possível realizar o cadastro. Verifique sua conexão.');
      }
    } finally {
      setLoading(false);
    }
  }

  const valorMarcado =
    tipoSelecao === 'area' ? areaInteresse : tipoSelecao === 'cidade' ? cidadeId : bairroId;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <BotaoIcone icone="arrow-back" rotulo="Voltar" onPress={() => router.back()} style={styles.backButton} />
          <Text style={styles.headerTitle} accessibilityRole="header">Criar conta</Text>
        </View>

        <ScrollView
          ref={rolagem}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.switchContainer}>
            <TouchableOpacity
              style={[styles.switchTab, styles.switchTabActive]}
              activeOpacity={1}
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
            >
              <Text style={[styles.switchText, styles.switchTextActive]}>
                Candidato
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.switchTab}
              onPress={() => router.replace('/(auth)/cadastro-empresa' as any)}
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
            >
              <Text style={styles.switchText}>Empresa</Text>
            </TouchableOpacity>
          </View>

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
              Seus dados ficam protegidos. Só mostramos a região aproximada.
            </Text>
          </View>

          <View onLayout={medir('nome')}>
            <Campo
              ref={registrar('nome')}
              rotulo="Nome completo"
              erro={erros.nome}
              placeholder="Seu nome"
              value={nome}
              onChangeText={setNome}
            />
          </View>

          <View onLayout={medir('email')}>
            <Campo
              ref={registrar('email')}
              rotulo="E-mail"
              erro={erros.email}
              placeholder="voce@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View onLayout={medir('telefone')}>
            <Campo
              ref={registrar('telefone')}
              rotulo="Telefone"
              erro={erros.telefone}
              placeholder="(83) 90000-0000"
              keyboardType="phone-pad"
              value={telefone}
              onChangeText={setTelefone}
            />
          </View>

          <Campo
            rotulo="WhatsApp (opcional)"
            placeholder="(83) 90000-0000"
            keyboardType="phone-pad"
            value={whatsapp}
            onChangeText={setWhatsapp}
          />

          <View onLayout={medir('area')}>
            <Seletor
              ref={registrar('area')}
              rotulo="Área de interesse"
              erro={erros.area}
              valor={areaSelecionada}
              placeholder="Selecione uma área"
              onPress={() => abrirSelecao('area')}
            />
          </View>

          <Aviso mensagem={erroLocalidades} onAcao={carregarLocalidades} />

          <View onLayout={medir('cidade')}>
            <Seletor
              ref={registrar('cidade')}
              rotulo="Cidade"
              erro={erros.cidade}
              valor={loadingLocalidades ? 'Carregando cidades...' : cidadeSelecionada}
              placeholder="Selecione a cidade"
              disabled={loadingLocalidades || localidades.length === 0}
              onPress={() => abrirSelecao('cidade')}
            />
          </View>

          <View onLayout={medir('bairro')}>
            <Seletor
              ref={registrar('bairro')}
              rotulo="Bairro"
              erro={erros.bairro}
              valor={bairroSelecionado}
              placeholder="Selecione o bairro"
              disabled={!cidadeId || bairrosDisponiveis.length === 0}
              onPress={() => abrirSelecao('bairro')}
            />
          </View>

          <View onLayout={medir('senha')}>
            <Campo
              ref={registrar('senha')}
              rotulo="Senha"
              erro={erros.senha}
              placeholder="Mínimo de 8 caracteres"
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
          </View>

          <View onLayout={medir('confirmacao')}>
            <Campo
              ref={registrar('confirmacao')}
              rotulo="Confirmação de senha"
              erro={erros.confirmacao}
              placeholder="Repita a senha"
              secureTextEntry={!mostrarConfirmacaoSenha}
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
              acessorio={
                <BotaoIcone
                  icone={mostrarConfirmacaoSenha ? 'eye-off-outline' : 'eye-outline'}
                  rotulo={mostrarConfirmacaoSenha ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                  cor={Cores.textoSuave}
                  onPress={() => setMostrarConfirmacaoSenha(!mostrarConfirmacaoSenha)}
                />
              }
            />
          </View>

          <Aviso mensagem={erro} />

          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonLoading]}
            onPress={handleCadastro}
            disabled={loading || loadingLocalidades}
            accessibilityRole="button"
            accessibilityLabel={loading ? 'Cadastrando' : 'Cadastrar'}
            accessibilityState={{ disabled: loading || loadingLocalidades, busy: loading }}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.submitButtonText}>Cadastrar</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.footerLink}
            onPress={() => router.back()}
            accessibilityRole="button"
          >
            <Text style={styles.footerText}>
              Já tem uma conta?{' '}
              <Text style={styles.footerTextBold}>Entrar</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={modalAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalAberto(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">
                {tipoSelecao === 'area'
                  ? 'Selecione uma área'
                  : tipoSelecao === 'cidade'
                    ? 'Selecione uma cidade'
                    : 'Selecione um bairro'}
              </Text>
              <BotaoIcone icone="close" rotulo="Fechar" tamanho={24} onPress={() => setModalAberto(false)} />
            </View>

            <ScrollView>
              {obterOpcoes().map((opcao) => {
                const marcada = opcao.value === valorMarcado;

                return (
                  <TouchableOpacity
                    key={opcao.value}
                    style={styles.option}
                    onPress={() => selecionarOpcao(opcao.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: marcada }}
                  >
                    <Text style={[styles.optionText, marcada && styles.optionTextMarcada]}>{opcao.label}</Text>
                    {marcada && <Ionicons name="checkmark" size={20} color={Cores.primaria} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    backgroundColor: '#f8fafc',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 40,
  },
  switchContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  switchTab: {
    flex: 1,
    minHeight: ALVO_MINIMO,
    justifyContent: 'center',
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  switchTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  switchText: {
    fontSize: 14,
    fontWeight: '600',
    color: Cores.textoSuave,
  },
  switchTextActive: {
    color: '#0b6643',
    fontWeight: '700',
  },
  privacyBox: {
    flexDirection: 'row',
    backgroundColor: '#e6f4ea',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  privacyIcon: {
    marginRight: 10,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: '#0b6643',
    lineHeight: 18,
  },
  submitButton: {
    backgroundColor: '#0b6643',
    minHeight: ALVO_MINIMO,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  submitButtonLoading: {
    opacity: 0.9,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  footerLink: {
    minHeight: ALVO_MINIMO,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#4b5563',
  },
  footerTextBold: {
    color: '#0b6643',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  option: {
    minHeight: ALVO_MINIMO,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    color: '#374151',
  },
  optionTextMarcada: {
    color: Cores.primaria,
    fontWeight: '700',
  },
});