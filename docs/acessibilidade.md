# Acessibilidade do aplicativo Emprego Perto de Você

## 1. Contexto e público

O aplicativo liga candidatos a vagas próximas de casa e permite que pequenas e médias empresas publiquem vagas e acompanhem candidaturas. Consideramos como cenário de uso: celular Android, muitas vezes na rua e sob sol, com uma mão; candidatos de idades e escolaridades variadas, incluindo pessoas mais velhas; e comerciantes que usam o app entre um atendimento e outro. São premissas de projeto, não resultado de pesquisa com usuários.

Uma auditoria sobre a `main` (commit `2a8a6ec`) mostrou que o fluxo principal não era utilizável com o TalkBack e quebrava com a fonte do sistema em 2,0. Os testes foram feitos em um Samsung SM-A155M (450 dpi), com Expo Go.

## 2. Critérios adotados

| Critério | Referência | Por que é pertinente aqui |
|---|---|---|
| Alvos de toque de no mínimo 48 × 48 dp | Guia do Android; WCAG 2.5.8 (que exige menos) | Uso com uma mão, na rua |
| Contraste de 4,5:1 em texto e 3:1 em bordas e controles | WCAG 1.4.3 e 1.4.11 | Leitura sob sol e por pessoas com baixa visão |
| Texto utilizável com fonte do sistema em 2,0 | WCAG 1.4.4 | Ajuste comum entre pessoas mais velhas |
| Nome, papel e estado em botões, abas, opções e campos | WCAG 1.3.1, 3.3.2 e 4.1.2 | Sem isso o TalkBack não diz o que é cada controle nem o que está marcado |
| Informação que não depende só de cor | WCAG 1.4.1 | Seleção marcada também com ✓ |
| Erros identificados no campo, com texto que ajude a corrigir | WCAG 3.3.1 e 3.3.3 | Cadastro e publicação são as portas de entrada |
| Resultados e falhas anunciados | WCAG 4.1.3 | Quem não vê a tela precisa saber se a ação funcionou |
| Confirmação antes de ação difícil de desfazer | WCAG 3.3.4 | Rejeitar candidato e cancelar candidatura |
| Alternativa ao conteúdo visual e a gestos de arrasto | WCAG 1.1.1 e 2.5.7 | Lista no lugar do mapa; botões no lugar do controle deslizante de distância |

## 3. O que foi feito

| Tela | Resumo |
|---|---|
| Base | Cores com contraste verificado, tema claro fixo e barra de status legível |
| Login e cadastros | Rótulo ligado a cada campo, erro por campo com foco no primeiro problema, seletores com valor, área segura |
| Mapa | Alternador "Mapa / Lista", avisos de localização, falha e resultado vazio |
| Filtros | Opções com estado, distância em 1, 2, 5 e 10 km, contador com o resultado real, abertura com os filtros em uso |
| Detalhe da vaga | Rótulos em português, rodapé que não cobre o texto, falhas anunciadas; o nome da empresa deixou de ser um botão que abria outra vaga |
| Candidaturas | Cartão lido de uma vez, abas, estados de erro e de lista vazia separados |
| Perfil | Campos e seletores rotulados, erro no campo, sucesso e falhas anunciados |
| Telas da empresa | Status com o nome do candidato, confirmação para rejeitar, opções em várias linhas, "Vaga publicada" e "Alterações salvas" |
| Barras de abas | Contraste e escala de fonte limitada a 1,3 (só nas barras, marcadores e avatares) |

## 4. Componentes reutilizáveis

Em `mobile/src/`:

| Arquivo | Função |
|---|---|
| `components/Campo.tsx` | Campo de texto com rótulo ligado e erro anunciado. Exporta `Seletor`, para campos que abrem lista |
| `components/Chip.tsx` | Opção de 48 dp com papel (`radio`, `checkbox` ou aba) e estado. Exporta `GrupoChips` |
| `components/BotaoIcone.tsx` | Botão só com ícone, com rótulo obrigatório |
| `components/Aviso.tsx` | Mensagem de erro, sucesso ou informação, anunciada, com "Tentar de novo" opcional. Deve ficar sempre renderizado, mesmo vazio |
| `hooks/use-foco-erro.ts` | Rola até o campo com erro e leva o foco a ele |
| `constants/rotulos.ts` | Traduz valores do banco (`servicos_gerais`, `manha`) para português |
| `constants/theme.ts` | `Cores`, `ALVO_MINIMO` e `ESCALA_MAXIMA_FIXOS` |

## 5. Itens não pertinentes

| Item | Justificativa |
|---|---|
| Legendas, audiodescrição, transcrição | Não há áudio nem vídeo |
| Conteúdo piscante e redução de movimento | Só há transições curtas de modal; nada pisca nem toca sozinho |
| Limite de tempo e extensão de sessão | Nenhuma tarefa é cronometrada (a expiração do login é um defeito, listado na seção 7) |
| CAPTCHA e autenticação cognitiva | O login é e-mail e senha, com opção de mostrar a senha |
| Atalhos de teclado e navegação de desktop | O alvo é celular Android; o foco por Tab entrou só como apoio ao teste |
| Idiomas múltiplos e escrita da direita para a esquerda | Público local, em português |
| Tabelas e gráficos | Não existem |
| Acessibilidade interna dos PDFs enviados | Conteúdo de terceiros; o app controla só o envio e a abertura |
| Orientação paisagem | Travada em retrato. É uma limitação conhecida, de baixa prioridade |
| Modo escuro | Não é requisito se o tema claro tiver contraste; o tema foi fixado em claro |

## 6. Limitações conhecidas

**Do teste**
- A navegação por gestos de deslizar do TalkBack não foi testada: os gestos injetados por `adb` não são reconhecidos. Usamos toque e tecla Tab, e a transcrição veio da opção "Mostrar saída de voz".
- Nos filtros em grade de "Candidatos", a ordem do Tab não segue a ordem visual. A ordem por deslizar não foi verificada.
- "Ver PDF" com o nome do candidato não foi visto no aparelho, porque nenhum candidato da empresa testada tinha currículo. Envio real de PDF também não foi testado.
- Não houve teste em iOS, nem com localização real, nem com pessoas que usam leitor de tela no dia a dia.
- O projeto não inclui o ESLint nas dependências. O lint foi rodado fora do repositório; restam 6 erros e 2 avisos, de regras que já falhavam antes deste trabalho.

**Do aplicativo**
- Depois de trocar o status de um candidato ou de rejeitar, o foco do TalkBack volta ao início da tela.
- Quando o mesmo candidato aparece em duas vagas, os botões de status têm o mesmo rótulo; a vaga é lida no cabeçalho do cartão.
- Com fonte em 2,0, busca, categorias, alternador e cartão ocupam quase todo o mapa. A visão em lista é a alternativa.
- No mapa, o marcador só ganha nome acessível por meio de um título, que também abre um balão visual.
- A candidatura enviada com sucesso não é anunciada: o rodapé passa a mostrar "Enviada" e "Cancelar candidatura".
- Nos alertas do sistema de sucesso ou falha, o TalkBack anunciou o título; o texto do corpo não foi captado.

## 7. Problemas encontrados fora do escopo de acessibilidade

Foram registrados e **não corrigidos**:

1. A opção "Empresas" dos filtros não faz nada.
2. Sem resultados no mapa, o cartão de uma vaga fora do filtro continua visível.
3. Token expirado não desloga; as telas ficam sem dados.
4. Datas podem sair um dia à frente à noite (o banco grava em UTC).
5. Candidatura rejeitada ainda oferece "Cancelar".
6. Candidaturas canceladas somem da lista, então o selo "Cancelada" nunca aparece.
7. O detalhe da vaga mostra "Enviada" qualquer que seja o status da candidatura.
8. A lista de vagas da empresa mostra "A combinar" em vagas que têm salário.
9. Falta o botão do status "Visto" na tela de candidatos.
10. `painel.tsx` não é usado e chama uma rota com nome diferente das demais.
11. O mapa oferece só 3 das 5 áreas como categoria rápida.
12. Ao publicar vaga, salário sem centavos é dividido por 100 ("1500" vira 15). Digite "1500,00". A tela de edição converte de outra forma.

Da lista original da auditoria, três itens foram resolvidos neste trabalho: o contador fixo dos filtros, a abertura dos filtros diferente do estado do mapa e o botão da empresa que abria outra vaga.

## 8. Como testar

**Pré-requisitos:** Docker, Python 3, Node.js, um celular Android com Expo Go e TalkBack, e depuração USB (`adb`). Instalação conforme o [README](../README.md).

```bash
# 1. Banco (recriar apaga todos os dados do ambiente de teste)
docker compose -f database/docker-compose.yml down -v
docker compose -f database/docker-compose.yml up -d

# 2. Backend (com o ambiente virtual ativo e backend/.env configurado)
cd backend && python run.py

# 3. Aplicativo, em outro terminal, com o celular no USB
adb reverse tcp:8000 tcp:8000
adb reverse tcp:8081 tcp:8081
cd mobile
echo "EXPO_PUBLIC_API_URL=http://localhost:8000" > .env   # sobrescreve um .env existente
npx expo start --localhost
```

Contas: `candidato1@email.com` e `empresa1@email.com`, senha `Teste@1234`.

**Fonte em 2,0:** `adb shell settings put system font_scale 2.0` (para voltar, `1.0`). Pelo aparelho, use o maior tamanho em Configurações > Visor > Tamanho e estilo da fonte, que pode não chegar a 2,0.

**TalkBack:** Configurações > Acessibilidade > TalkBack. Deslize para avançar entre itens e toque duas vezes para ativar.

**Mostrar saída de voz** (a fala aparece escrita na tela, útil para projetar): configurações do TalkBack, seção "Visual", "Mostrar saída de voz".

**Verificação de tipos:** `cd mobile && npx tsc --noEmit`.

## 9. Roteiro de demonstração (TalkBack e fonte 2,0)

**Antes:** recrie o banco (passo 1 acima), para que contagens e nomes coincidam. Negue a localização ao Expo Go, para o app usar o bairro do perfil. Comece na tela de login, com a fonte em 2,0 e o TalkBack ligado. As falas abaixo foram transcritas nos testes, exceto onde marcado como *esperada*; nos passos 6 e 10, o nome da vaga foi adaptado ao roteiro. A ordem das palavras pode variar com a versão do TalkBack.

| # | O que fazer | O que o leitor fala | O que isso mostra |
|---|---|---|---|
| 1 | Foque o campo de e-mail. Depois entre como candidato1 | "voce@email.com, Caixa de edição para E-mail" | Rótulo ligado ao campo |
| 2 | No mapa, ative "Lista" | "selecionado, Ver em lista, Aba" e "6 vagas" | Alternativa ao mapa, com total anunciado |
| 3 | Abra os filtros, marque "Comércio" e depois feche | "Abrir filtros, Botão" e "Mostrar 3 vagas" | Filtro com estado e contador real |
| 4 | Foque "Operador de Caixa" na lista e abra | "Operador de Caixa, Mercado Guarabirense, Novo, Comércio, 0,8 km, Botão, Abre os detalhes da vaga" | Item lido de uma vez; texto grande sem corte |
| 5 | Ative "Candidatar-me a esta vaga" e explore o rodapé | "Candidatar-me a esta vaga, Botão"; depois "Cancelar candidatura, Botão" (*esperada*) | Botão alcançável acima da barra do Android |
| 6 | Vá à aba Candidaturas, toque em "Cancelar" de Operador de Caixa e escolha "Manter candidatura" | "selecionado, Candidaturas, Aba"; "Cancelar candidatura para Operador de Caixa, Botão"; "Tem certeza de que deseja cancelar sua candidatura para Operador de Caixa? Esta ação não pode ser desfeita."; "MANTER CANDIDATURA, Botão" | Confirmação antes de perder a candidatura |
| 7 | Em Perfil, edite o nome para "Jo" e salve; corrija e salve de novo | "Nome completo. Erro: O nome deve conter no mínimo 3 caracteres." e "Informações atualizadas com sucesso." | Erro no campo, com foco, e sucesso anunciado |
| 8 | Ative "Sair" e entre como empresa1 | "Sair, Botão"; depois "Painel de Vagas da Empresa, Título" | Saída acessível e título de tela |
| 9 | "Nova vaga": publique com título "Ab"; corrija o título, preencha o salário com **1500,00** e publique | "…Caixa de edição para Título. Erro: O título deve conter no mínimo 5 caracteres." e "Vaga publicada, Título" | Erro que explica como corrigir; confirmação |
| 10 | Em Candidatos, marque Maria Oliveira como "Entrevista". Depois rejeite Joao da Silva na vaga Operador de Caixa | "Status de Maria Oliveira alterado para Entrevista."; "Rejeitar a candidatura de Joao da Silva para Operador de Caixa?"; "REJEITAR, Botão"; "Candidatura de Joao da Silva rejeitada." | Rótulo com nome, confirmação e resultado anunciado |

**Depois:** desligue o TalkBack, volte a fonte para 1,0 e recrie o banco se for repetir o roteiro.
