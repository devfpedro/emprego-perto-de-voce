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
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, ApiService, AuthService } from '../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo from '@/components/Campo';
import Chip from '@/components/Chip';
import { ALVO_MINIMO, Cores } from '@/constants/theme';
import { useFocoNoErro } from '@/hooks/use-foco-erro';

const SETORES = [
  { label: 'Alimentação', value: 'alimentacao' },
  { label: 'Comércio', value: 'comercio' },
  { label: 'Saúde', value: 'saude' },
  { label: 'Serviços Gerais', value: 'servicos_gerais' },
  { label: 'Educação', value: 'educacao' },
];

export default function CadastroEmpresaScreen() {
  const router = useRouter();

  const [nome, setNome] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacaoSenha, setMostrarConfirmacaoSenha] = useState(false);
  const [telefone, setTelefone] = useState('');
  const [descricao, setDescricao] = useState('');
  const [setor, setSetor] = useState('');
  const [site, setSite] = useState('');

  const [localidades, setLocalidades] = useState<any[]>([]);
  const [cidadeId, setCidadeId] = useState<number | null>(null);
  const [bairroId, setBairroId] = useState<number | null>(null);
  const [cidadeTexto, setCidadeTexto] = useState('');
  const [bairroTexto, setBairroTexto] = useState('');

  const [loadingLocalidades, setLoadingLocalidades] = useState(true);
  const [loadingEnvio, setLoadingEnvio] = useState(false);
  const [erro, setErro] = useState('');
  const [campoComErro, setCampoComErro] = useState('');
  const [erroLocalidades, setErroLocalidades] = useState('');
  const { rolagem, medir, registrar, irPara } = useFocoNoErro();

  useEffect(() => {
    carregarLocalidades();
  }, []);

  async function carregarLocalidades() {
    try {
      setLoadingLocalidades(true);
      setErroLocalidades('');
      const response = await ApiService.get('/localidades');
      if (Array.isArray(response.data) && response.data.length > 0) {
        setLocalidades(response.data);
        setCidadeId(response.data[0].id);
        if (response.data[0].bairros && response.data[0].bairros.length > 0) {
          setBairroId(response.data[0].bairros[0].id);
        }
      }
    } catch (e) {
      console.error(e);
      setErroLocalidades('Não foi possível carregar as cidades e bairros.');
    } finally {
      setLoadingLocalidades(false);
    }
  }

  const cidadeAtual = localidades.find((c) => c.id === cidadeId);
  const bairrosDisponiveis = cidadeAtual?.bairros || [];

  function falhar(campo: string, mensagem: string) {
    setErro(mensagem);
    setCampoComErro(campo);
    irPara(campo);
  }

  const erroDe = (campo: string) => (campoComErro === campo ? erro : undefined);

  async function handleCadastrar() {
    setErro('');
    setCampoComErro('');

    if (!nome.trim()) {
      falhar('nome', 'Informe o nome da empresa.');
      return;
    }
    if (cnpj.replace(/\D/g, '').length !== 14) {
      falhar('cnpj', 'CNPJ deve conter 14 dígitos válidos.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      falhar('email', 'Informe um e-mail válido.');
      return;
    }
    if (senha.length < 8) {
      falhar('senha', 'A senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (senha !== confirmarSenha) {
      falhar('confirmarSenha', 'As senhas não coincidem.');
      return;
    }
    if (!setor) {
      falhar('setor', 'Selecione um setor.');
      return;
    }
    if (site && !site.startsWith('http')) {
      falhar('site', 'Informe uma URL válida.');
      return;
    }
    if (localidades.length === 0 && !cidadeTexto.trim()) {
      falhar('cidade', 'Informe a cidade da empresa.');
      return;
    }
    if (localidades.length === 0 && !bairroTexto.trim()) {
      falhar('bairro', 'Informe o bairro da empresa.');
      return;
    }

    try {
      setLoadingEnvio(true);
      const payload = {
        perfil: 'empresa',
        nome,
        cnpj: cnpj.replace(/\D/g, ''),
        email,
        senha,
        telefone: telefone.replace(/\D/g, ''),
        descricao,
        setor,
        site,
        cidadeId,
        bairroId,
        cidade: cidadeTexto.trim(),
        bairro: bairroTexto.trim(),
      };

      await ApiService.post('/auth/cadastro', payload);
      const respostaLogin = await AuthService.login(email.trim(), senha);
      const { token, perfil, usuario } = respostaLogin.data;

      await AsyncStorage.setItem('@emprego_token', token);
      await AsyncStorage.setItem('@emprego_perfil', perfil);
      await AsyncStorage.setItem('@emprego_user_data', JSON.stringify(usuario));

      router.replace('/(empresa)/vagas' as any);
      } catch (err) {
      if (err instanceof ApiError) {
        setErro(err.message);
      } else if (err instanceof Error) {
        setErro(err.message);
      } else {
        setErro('Erro ao realizar cadastro. Tente novamente.');
      }
    } finally {
      setLoadingEnvio(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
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
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Seletor de Tipo de Cadastro (Abas) */}
          <View style={styles.switchContainer}>
            <TouchableOpacity
              style={styles.switchTab}
              onPress={() => router.replace('/(auth)/cadastro-candidato' as any)}
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
            >
              <Text style={styles.switchText}>Candidato</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchTab, styles.switchTabActive]}
              activeOpacity={1}
              accessibilityRole="tab"
              accessibilityState={{ selected: true }}
            >
              <Text style={[styles.switchText, styles.switchTextActive]}>Empresa</Text>
            </TouchableOpacity>
          </View>

          <View onLayout={medir('nome')}>
            <Campo
              ref={registrar('nome')}
              rotulo="Nome da Empresa"
              erro={erroDe('nome')}
              placeholder="Ex.: Padaria Pão Quente"
              value={nome}
              onChangeText={setNome}
            />
          </View>

          <View onLayout={medir('cnpj')}>
            <Campo
              ref={registrar('cnpj')}
              rotulo="CNPJ"
              erro={erroDe('cnpj')}
              placeholder="00.000.000/0000-00"
              value={cnpj}
              onChangeText={setCnpj}
              keyboardType="numeric"
            />
          </View>

          <View onLayout={medir('email')}>
            <Campo
              ref={registrar('email')}
              rotulo="E-mail Corporativo"
              erro={erroDe('email')}
              placeholder="contato@empresa.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View onLayout={medir('senha')}>
            <Campo
              ref={registrar('senha')}
              rotulo="Senha"
              erro={erroDe('senha')}
              placeholder="Mínimo de 8 caracteres"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry={!mostrarSenha}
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

          <View onLayout={medir('confirmarSenha')}>
            <Campo
              ref={registrar('confirmarSenha')}
              rotulo="Confirmação de Senha"
              erro={erroDe('confirmarSenha')}
              placeholder="Repita a senha"
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
              secureTextEntry={!mostrarConfirmacaoSenha}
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

          <Campo
            rotulo="Telefone / WhatsApp"
            placeholder="(83) 90000-0000"
            value={telefone}
            onChangeText={setTelefone}
            keyboardType="phone-pad"
          />

          <Campo
            rotulo="Descrição (opcional)"
            placeholder="Conte um pouco sobre a empresa"
            value={descricao}
            onChangeText={setDescricao}
            multiline
            style={styles.descricao}
          />

          <View onLayout={medir('setor')}>
            <GrupoChips titulo="Setor" erro={erroDe('setor')} tituloRef={registrar('setor')}>
              {SETORES.map((s) => (
                <Chip
                  key={s.value}
                  rotulo={s.label}
                  selecionado={setor === s.value}
                  onPress={() => setSetor(s.value)}
                />
              ))}
            </GrupoChips>
          </View>

          <View onLayout={medir('site')}>
            <Campo
              ref={registrar('site')}
              rotulo="Site (opcional)"
              erro={erroDe('site')}
              placeholder="https://suaempresa.com.br"
              value={site}
              onChangeText={setSite}
              autoCapitalize="none"
            />
          </View>

          <Aviso mensagem={erroLocalidades} onAcao={carregarLocalidades} />

          {loadingLocalidades ? (
            <ActivityIndicator
              color="#0b6643"
              size="small"
              style={styles.carregandoLocalidades}
              accessibilityLabel="Carregando cidades"
            />
          ) : localidades.length > 0 ? (
            <>
              <GrupoChips titulo="Cidade">
                {localidades.map((loc) => (
                  <Chip
                    key={loc.id}
                    rotulo={loc.nome}
                    selecionado={cidadeId === loc.id}
                    onPress={() => {
                      setCidadeId(loc.id);
                      setBairroId(loc.bairros && loc.bairros.length > 0 ? loc.bairros[0].id : null);
                    }}
                  />
                ))}
              </GrupoChips>

              <GrupoChips titulo="Bairro">
                {bairrosDisponiveis.map((b: any) => (
                  <Chip
                    key={b.id}
                    rotulo={b.nome}
                    selecionado={bairroId === b.id}
                    onPress={() => setBairroId(b.id)}
                  />
                ))}
              </GrupoChips>
            </>
          ) : (
            <>
              <View onLayout={medir('cidade')}>
                <Campo
                  ref={registrar('cidade')}
                  rotulo="Cidade"
                  erro={erroDe('cidade')}
                  placeholder="Ex.: Guarabira"
                  value={cidadeTexto}
                  onChangeText={setCidadeTexto}
                />
              </View>

              <View onLayout={medir('bairro')}>
                <Campo
                  ref={registrar('bairro')}
                  rotulo="Bairro"
                  erro={erroDe('bairro')}
                  placeholder="Ex.: Centro"
                  value={bairroTexto}
                  onChangeText={setBairroTexto}
                />
              </View>
            </>
          )}

          {/* Erros do servidor; os de campo aparecem junto do próprio campo. */}
          <Aviso mensagem={campoComErro ? '' : erro} />

          <TouchableOpacity
            style={[styles.submitButton, loadingEnvio && { opacity: 0.8 }]}
            onPress={handleCadastrar}
            disabled={loadingEnvio}
            accessibilityRole="button"
            accessibilityLabel={loadingEnvio ? 'Cadastrando empresa' : 'Cadastrar Empresa'}
            accessibilityState={{ disabled: loadingEnvio, busy: loadingEnvio }}
          >
            {loadingEnvio ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>Cadastrar Empresa</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.termsText}>
            Ao cadastrar, você aceita os Termos de uso e a Política de privacidade.
          </Text>

          <TouchableOpacity
            style={styles.loginLinkButton}
            onPress={() => router.push('/(auth)/login' as any)}
            accessibilityRole="button"
          >
            <Text style={styles.loginLinkText}>
              Já tem uma conta? <Text style={styles.loginLinkHighlight}>Entrar</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Opções de escolha única, quebrando linha para nenhuma ficar escondida. */
function GrupoChips({
  titulo,
  erro,
  tituloRef,
  children,
}: {
  titulo: string;
  erro?: string;
  tituloRef?: React.ComponentProps<typeof Text>['ref'];
  children: React.ReactNode;
}) {
  return (
    <View style={styles.inputGroup} accessibilityRole="radiogroup" accessibilityLabel={titulo}>
      <Text
        ref={tituloRef}
        style={styles.label}
        accessible
        accessibilityLabel={erro ? `${titulo}. Erro: ${erro}` : titulo}
      >
        {titulo}
      </Text>
      <View style={styles.setoresRow}>{children}</View>
      <View accessibilityLiveRegion="polite" collapsable={false}>
        {erro ? <Text style={styles.erroGrupo}>{erro}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
  scrollBody: {
    padding: 20,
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
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  setoresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  erroGrupo: {
    color: Cores.erro,
    fontSize: 12,
    marginTop: 4,
  },
  descricao: {
    minHeight: 80,
  },
  carregandoLocalidades: {
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  submitButton: {
    backgroundColor: '#0b6643',
    minHeight: 50,
    paddingVertical: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  termsText: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 16,
  },
  loginLinkButton: {
    minHeight: ALVO_MINIMO,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  loginLinkText: {
    fontSize: 13,
    color: '#6b7280',
  },
  loginLinkHighlight: {
    color: '#0b6643',
    fontWeight: '700',
  },
});
