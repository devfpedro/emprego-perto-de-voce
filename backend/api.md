# Contrato de API — Emprego Perto de Você (Semana 1)

Especificação técnica das rotas REST, payloads, validações, respostas e **mapeamento de telas** do MVP da plataforma **Emprego Perto de Você**.

## 📄 1. Convenções Gerais

- **Formato de Dados:** Requisições e respostas usam `application/json`, exceto upload de arquivos (`multipart/form-data`) e downloads binários.
- **Códigos/Enums:** Valores de enums devem ser enviados e retornados estritamente em **letras minúsculas e sem acentuação**.
- **Autenticação:** As rotas protegidas exigem o cabeçalho `Authorization: Bearer <TOKEN_JWT>`.
- **CORS:** só as origens listadas na variável de ambiente `CORS_ORIGINS` (separadas por vírgula) recebem permissão no navegador. Sem a variável, valem as de desenvolvimento: `http://localhost:8081`, `http://127.0.0.1:8081` e `http://localhost:19006`. O app no celular não envia `Origin` e não é afetado.
- **Datas:** ISO 8601 em UTC, com o fuso explícito (`+00:00`). O cliente converte para o horário local.
- **Erros de Validação (HTTP 400):**
  ```json
  { "erro": "Descrição detalhada da falha." }
  ```
- **Conflitos/Duplicidades (HTTP 409):**
  ```json
  { "erro": "Recurso, e-mail ou CNPJ já cadastrado." }
  ```

---

## 🗂️ 2. Domínios e Listas Fechadas (Enums)

| Domínio | Valores Aceitos no JSON |
| --- | --- |
| **Perfil** | `candidato`, `empresa` |
| **Área de Atuação** | `alimentacao`, `comercio`, `saude`, `servicos_gerais`, `educacao` |
| **Tipo de Contrato** | `clt`, `meio_periodo`, `temporario`, `estagio` |
| **Regime de Trabalho** | `presencial`, `hibrido`, `remoto` |
| **Turno de Trabalho** | `integral`, `manha`, `tarde`, `noturno` |
| **Status da Vaga** | `aberta`, `pausada`, `encerrada`, `cancelada` |
| **Status da Candidatura** | `enviada`, `em_analise`, `curriculo_visto`, `entrevista`, `encerrada`, `rejeitada`, `cancelada` |

---

## 🔑 3. Autenticação & Geral

### `POST /auth/cadastro`

Cria uma nova conta de usuário (Candidato ou Empresa).

- **Tela Utilizadora:** `Autenticação / CadastroCandidato` ou `Autenticação / CadastroEmpresa`
- **Headers:** `Content-Type: application/json`
- **Body (Perfil Candidato):**
  ```json
  {
    "perfil": "candidato",
    "nome": "Juan Nicolas",
    "email": "juan@exemplo.com",
    "senha": "senhaSegura123",
    "telefone": "83988887777",
    "whatsapp": "83988887777",
    "areaInteresse": "servicos_gerais",
    "cidadeId": 1,
    "bairroId": 10
  }
  ```

- **Body (Perfil Empresa):**
  ```json
  {
    "perfil": "empresa",
    "nome": "Padaria Guarabira Ltda",
    "cnpj": "12345678000195",
    "email": "contato@padaria.com",
    "senha": "senhaSegura123",
    "telefone": "8332710000",
    "descricao": "Padaria e confeitaria tradicional.",
    "setor": "alimentacao",
    "site": "https://padariaguarabira.com.br",
    "cidadeId": 1,
    "bairroId": 10
  }
  ```

- **Validações:**
  - O nome do candidato ou da empresa deve conter no mínimo 3 caracteres.
  - A `areaInteresse` do candidato deve corresponder a um dos valores aceitos na lista de Área de Atuação.
  - O `setor` da empresa deve corresponder a um dos valores aceitos na lista de Área de Atuação.
  - O CNPJ da empresa deve conter 14 dígitos válidos.

- **Respostas:**
  - `201 Created`:
    ```json
    { "mensagem": "Usuário cadastrado com sucesso", "id": 1 }
    ```
  - `400 Bad Request`:
    ```json
    { "erro": "O nome deve conter no mínimo 3 caracteres." }
    ```
    ```json
    { "erro": "Área de interesse inválida." }
    ```
    ```json
    { "erro": "Setor inválido." }
    ```
    ```json
    { "erro": "CNPJ deve conter 14 dígitos válidos." }
    ```
  - `409 Conflict`:
    ```json
    { "erro": "Este e-mail já está em uso." }
    ```
    ```json
    { "erro": "Este CNPJ já está em uso." }
    ```

---

### `POST /auth/login`

Autentica o usuário e retorna o token JWT.

- **Tela Utilizadora:** `Autenticação / Login`
- **Body:**
  ```json
  {
    "email": "juan@exemplo.com",
    "senha": "senhaSegura123"
  }
  ```

- **Respostas:**
  - `200 OK`:
    ```json
    {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "perfil": "candidato",
      "usuario": {
        "id": 1,
        "nome": "Juan Nicolas",
        "email": "juan@exemplo.com"
      }
    }
    ```
  - `401 Unauthorized`: `{ "erro": "E-mail ou senha inválidos." }`
  - `429 Too Many Requests`: `{ "erro": "Muitas tentativas de login. Aguarde alguns minutos e tente novamente." }`

- **Limite de tentativas:** após 5 falhas em 5 minutos para o mesmo e-mail e endereço IP, novas tentativas recebem `429`, mesmo com a senha correta, até a falha mais antiga completar 5 minutos. O cabeçalho `Retry-After` informa a espera em segundos. Um login bem-sucedido zera a contagem. A contagem fica em memória e é perdida ao reiniciar o servidor.
- E-mail inexistente e senha errada têm a mesma resposta e tempo de processamento equivalente.

---

### `GET /auth/perfil`

Retorna os dados atuais do candidato autenticado, incluindo telefone, área de interesse e região cadastrada.

- **Tela Utilizadora:** `Candidato / Perfil`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>`
- **Respostas:**
  - `200 OK`:
    ```json
    {
      "id": 1,
      "nome": "Juan Nicolas",
      "email": "juan@exemplo.com",
      "telefone": "83988880000",
      "areaInteresse": "comercio",
      "cidadeId": 1,
      "cidade": "Guarabira",
      "bairroId": 10,
      "bairro": "Centro"
    }
  ```
  - `401 Unauthorized`: token ausente, inválido ou expirado.
  - `403 Forbidden`: o usuário autenticado não é candidato.
  - `404 Not Found`: candidato não encontrado.

---

### `PUT /auth/perfil`

Atualiza os dados da conta do candidato autenticado. O telefone deve conter 10 ou 11 dígitos; o e-mail precisa ser único. O novo e-mail será usado no próximo login.

- **Headers:** `Authorization: Bearer <TOKEN_JWT>`
- **Corpo:**
  ```json
  {
    "nome": "Juan Nicolas",
    "email": "juan@exemplo.com",
    "telefone": "83988880000",
    "areaInteresse": "comercio",
    "bairroId": 10
  }
  ```
- **Respostas:** retorna `200 OK` com o perfil atualizado no mesmo formato de `GET /auth/perfil`; `400 Bad Request` para campos inválidos; `401 Unauthorized` para token inválido ou ausente; `403 Forbidden` para perfil que não seja candidato; `409 Conflict` se o e-mail já estiver em uso; `404 Not Found` se o candidato ou bairro não existir.

---

### `GET /localidades`

Retorna as cidades e seus respectivos bairros com coordenadas geográficas.

- **Tela Utilizadora:** `Autenticação / CadastroCandidato`, `Autenticação / CadastroEmpresa` e `Empresa / CriarVaga`
- **Respostas:**
  - `200 OK`:
    ```json
    [
      {
        "id": 1,
        "nome": "Guarabira",
        "bairros": [
          {
            "id": 10,
            "nome": "Centro",
            "latitude": -6.8551,
            "longitude": -35.4912
          }
        ]
      }
    ]
    ```

---

## 💼 4. Rotas do Candidato & Públicas

### `GET /vagas`

Lista vagas ativas (`aberta`) com cálculo de distância por Haversine.

- **Tela Utilizadora:** `Candidato / MapaInicial` e `Candidato / ModalFiltros`
- **Query Params:** `q`, `area`, `contrato`, `bairroId`, `lat`, `lng`, `raioKm`
- **Localização:** `lat` vai de -90 a 90, `lng` de -180 a 180 e `raioKm` deve ser maior que zero (padrão: 10). Use ponto como separador decimal. Sem `lat` e `lng`, a busca de um candidato autenticado usa as coordenadas do bairro cadastrado.
- **Respostas:**
  - `200 OK`:
    ```json
    {
      "total": 1,
      "itens": [
        {
          "id": 12,
          "titulo": "Atendente de Balcão",
          "area": "alimentacao",
          "contrato": "clt",
          "empresa": { "id": 4, "nome": "Padaria Guarabira Ltda" },
          "bairro": {
                    "id": 10,
                    "nome": "Centro",
                    "latitude": -6.8548,
                    "longitude": -35.4902
                  },
         "distanciaKm": 1.4
        }
      ]
    }
    ```
    Sem coordenadas (nem informadas, nem do candidato), uma busca sem resultados responde `200` com `{ "total": 0, "itens": [] }`.
  - `400 Bad Request`: `{ "erro": "Parâmetros de geolocalização ou raio inválidos." }` ou `{ "erro": "O parâmetro bairroId deve ser um número inteiro." }`
  - `404 Not Found`: busca por proximidade sem nenhuma vaga dentro do raio que atenda aos filtros. `{ "erro": "Nenhuma vaga encontrada nas proximidades." }` O app trata esta resposta como lista vazia.

---

### `GET /vagas/:id`

Exibe os detalhes de uma vaga específica.

- **Tela Utilizadora:** `Candidato / DetalhesVaga`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(opcional)*
- **Respostas:**
  - `200 OK`:
    ```json
    {
      "id": 12,
      "titulo": "Atendente de Balcão",
      "descricao": "Atendimento ao cliente e organização do balcão.",
      "requisitos": "Ensino médio completo.",
      "area": "alimentacao",
      "contrato": "clt",
      "regime": "presencial",
      "turno": "integral",
      "salario": 1412.00,
      "status": "aberta",
      "empresa": { "id": 4, "nome": "Padaria Guarabira Ltda" },
      "bairro": { "id": 10, "nome": "Centro" },
      "minhaCandidatura": { "id": 99, "status": "em_analise" }
    }
    ```
  - `404 Not Found`: `{ "erro": "Vaga não encontrada." }`

---

### `POST /vagas/:id/candidaturas`

Inscreve o candidato logado na vaga.

- **Tela Utilizadora:** `Candidato / DetalhesVaga`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil candidato)*
- **Respostas:**
  - `201 Created`: `{ "id": 99, "vagaId": 12, "status": "enviada" }`
  - `403 Forbidden`: `{ "erro": "Apenas candidatos podem se candidatar a vagas." }`
  - `404 Not Found`: `{ "erro": "Vaga não encontrada." }`
  - `409 Conflict`:
    - vaga pausada, encerrada ou cancelada: `{ "erro": "Esta vaga não está aberta para candidaturas." }`
    - já existe candidatura não cancelada para a vaga: `{ "erro": "Você já se candidatou a esta vaga." }`

---

### `GET /candidaturas/minhas`

Retorna a candidatura mais recente do candidato para cada vaga. Candidaturas canceladas não aparecem; as rejeitadas continuam visíveis para o candidato com o status correspondente.

- **Tela Utilizadora:** `Candidato / MinhasCandidaturas`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil candidato)*
- **Respostas:**
  - `200 OK`:
    ```json
    [
      {
        "id": 99,
        "vaga": { "id": 12, "titulo": "Atendente de Balcão" },
        "empresa": "Padaria Guarabira Ltda",
        "bairro": "Centro",
        "data": "2026-11-04T10:00:00+00:00",
        "status": "enviada"
      }
    ]
    ```

---

### `POST /candidaturas/:id/cancelar`

Cancela uma candidatura ativa ou rejeitada do candidato autenticado. Ela deixa de aparecer na lista do candidato, mas permanece no histórico; depois do cancelamento, o candidato pode se candidatar novamente à mesma vaga.

- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil candidato)*
- **Respostas:**
  - `200 OK`: `{ "id": 99, "status": "cancelada", "mensagem": "Candidatura cancelada com sucesso." }`
  - `403 Forbidden`: somente candidatos podem cancelar candidaturas.
  - `404 Not Found`: candidatura não encontrada para o candidato autenticado.
  - `409 Conflict`: candidatura já está em estado final.

---

### `GET /curriculos`

Consulta se o candidato logado já possui um currículo enviado.

- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil candidato)*
- **Respostas:**
  - `200 OK`: `{ "temCurriculo": true, "nomeArquivo": "curriculo.pdf" }`
  - `403 Forbidden`: `{ "erro": "Apenas candidatos podem consultar seus currículos." }`

---

### `POST /curriculos`

Envia ou substitui o currículo PDF do candidato logado. O arquivo fica em armazenamento privado; o ID do candidato é obtido pelo token.

- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil candidato)*
- **Content-Type:** `multipart/form-data`
- **Campo do arquivo:** `arquivo`
- **Validações:** PDF válido, extensão `.pdf` e tamanho máximo de 5 MiB.
- **Respostas:**
  - `201 Created`: `{ "mensagem": "Currículo enviado com sucesso.", "nomeArquivo": "curriculo.pdf" }`
  - `400 Bad Request`: arquivo ausente ou PDF inválido.
  - `403 Forbidden`: somente candidatos podem enviar currículos.
  - `413 Payload Too Large`: arquivo acima de 5 MiB.

---

### `GET /empresas`

Lista as empresas cadastradas e o total de vagas abertas.

- **Tela Utilizadora:** `Candidato / MapaInicial`
- **Query Params:** `q`, `area`, `lat`, `lng`, `raioKm`
- **Respostas:**
  - `200 OK`:
    ```json
    [
      {
        "id": 4,
        "nome": "Padaria Guarabira Ltda",
        "setor": "alimentacao",
        "qtdVagasAbertas": 3,
        "bairro": { "id": 10, "nome": "Centro", "latitude": -6.8551, "longitude": -35.4912 }
      }
    ]
    ```

---

### `GET /empresas/:id`

Exibe os detalhes da empresa e suas vagas ativas.

- **Tela Utilizadora:** `Candidato / DetalhesEmpresa`
- **Respostas:**
  - `200 OK`:
    ```json
    {
      "id": 4,
      "nome": "Padaria Guarabira Ltda",
      "setor": "alimentacao",
      "descricao": "Padaria tradicional.",
      "telefone": "8332710000",
      "site": "https://padariaguarabira.com.br",
      "bairro": "Centro",
      "distanciaKm": 1.4,
      "vagasAbertas": [
        { "id": 12, "titulo": "Atendente de Balcão", "contrato": "clt", "salario": 1412.00 }
      ]
    }
    ```

---

## 🏢 5. Painel da Empresa

### `POST /vagas`

Publica uma nova vaga.

- **Tela Utilizadora:** `Empresa / CriarVaga`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil empresa)*
- **Body:**
  ```json
  {
    "titulo": "Auxiliar de Cozinha",
    "descricao": "Auxilio na preparação de alimentos e limpeza geral.",
    "requisitos": "Disponibilidade para turno matutino.",
    "area": "alimentacao",
    "contrato": "clt",
    "regime": "presencial",
    "turno": "manha",
    "cidadeId": 1,
    "bairroId": 10,
    "salario": 1500.00
  }
  ```

- **Respostas:**
  - `201 Created`: `{ "id": 13, "status": "aberta", "mensagem": "Vaga criada com sucesso!" }`
  - `400 Bad Request`: `{ "erro": "A descrição deve conter no mínimo 20 caracteres." }`

---

### `PUT /vagas/:id`

Atualiza dados ou status de uma vaga (`aberta`, `pausada`, `encerrada`, `cancelada`).

- **Tela Utilizadora:** `Empresa / EditarVaga`
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil empresa)*
- **Body:**
  ```json
  {
    "titulo": "Auxiliar de Cozinha",
    "descricao": "Auxilio na preparação de alimentos e limpeza geral.",
    "requisitos": "Disponibilidade para turno matutino.",
    "area": "alimentacao",
    "contrato": "clt",
    "regime": "presencial",
    "turno": "manha",
    "cidadeId": 1,
    "bairroId": 10,
    "salario": 1600.00,
    "status": "pausada"
  }
  ```

- **Atualização:** a rota continua sendo `PUT` (não há `PATCH`) e os demais campos do exemplo são obrigatórios; `cidadeId` é ignorado. A exceção é o `salario`:
  - omitido: o valor gravado é mantido;
  - `null`: o salário é removido;
  - número entre `0.01` e `99999999.99`: o salário é substituído.

- **Respostas:**
  - `200 OK`: `{ "mensagem": "Vaga atualizada com sucesso." }`
  - `400 Bad Request` (salário): `{ "erro": "O salário deve ser maior que zero ou nulo." }`, `{ "erro": "O salário informado é maior que o permitido." }` ou `{ "erro": "O salário deve ser um valor numérico válido." }`
  - `403 Forbidden`: `{ "erro": "Sua empresa não tem permissão para alterar esta vaga." }`
  - `404 Not Found`: `{ "erro": "Vaga não encontrada." }`

---

### `GET /empresa/vagas`

Retorna métricas do painel e as vagas da empresa logada. `salario` é `null` quando a vaga não informa valor.

- **Tela Utilizadora:** `Empresa / Painel` (Aba Vagas)
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil empresa)*
- **Respostas:**
  - `200 OK`:
    ```json
    {
      "vagasAbertas": 2,
      "totalCandidaturas": 15,
      "itens": [
        {
          "id": 12,
          "titulo": "Atendente de Balcão",
          "status": "aberta",
          "area": "comercio",
          "contrato": "clt",
          "regime": "presencial",
          "turno": "integral",
          "salario": 1500.00,
          "qtdCandidaturas": 8,
          "dataCriacao": "2026-11-01T12:00:00+00:00"
        }
      ]
    }
    ```

---

### `GET /empresa/candidaturas`

Na lista normal, retorna no máximo uma candidatura ativa por candidato e vaga, considerando o registro mais recente; canceladas e rejeitadas ficam ocultas. Com `status=rejeitada`, retorna o histórico de todas as candidaturas rejeitadas da empresa, sem deduplicar candidatos. Use `vagaId` junto de `status=rejeitada` para consultar os rejeitados de uma vaga específica.

- **Tela Utilizadora:** `Empresa / Candidatos` (Aba Candidatos)
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil empresa)*
- **Query Params:** `vagaId`, `status`
- **Respostas:**
  - `200 OK`:
    ```json
    [
      {
        "id": 99,
        "vagaId": 12,
        "candidatoNome": "Juan Nicolas",
        "cargoPretendido": "Atendente de Balcão",
        "bairro": "Centro",
        "dataCandidatura": "2026-11-04T10:00:00+00:00",
        "status": "enviada",
        "urlCurriculoPdf": "/curriculos/download/<TOKEN_TEMPORARIO>"
      }
    ]
    ```

`urlCurriculoPdf` é um caminho relativo assinado com validade de 15 minutos. O app deve combiná-lo com `EXPO_PUBLIC_API_URL`; o download revalida que a empresa autenticada na listagem ainda é dona da vaga, e o arquivo não fica exposto como conteúdo estático.

---

### `GET /curriculos/download/<token>`

Baixa o PDF de uma candidatura usando o link temporário recebido em `urlCurriculoPdf`. O token é uma autorização de curta duração; o endpoint consulta novamente a vaga e a empresa responsável antes de entregar o arquivo.

- **Respostas:**
  - `200 OK`: arquivo `application/pdf`.
  - `401 Unauthorized`: token inválido ou expirado.
  - `404 Not Found`: candidatura, currículo ou autorização não encontrados.

---

### `PATCH /candidaturas/:id/status`

Altera o status da candidatura no processo seletivo.

- **Tela Utilizadora:** `Empresa / Candidatos` (Aba Candidatos)
- **Headers:** `Authorization: Bearer <TOKEN_JWT>` *(Requer perfil empresa)*
- **Body:**
  ```json
  {
    "status": "em_analise"
  }
  ```

- **Regras de transição:**

  | Status atual | A empresa pode mudar para |
  | --- | --- |
  | `enviada`, `em_analise`, `curriculo_visto`, `entrevista` | qualquer um destes, `rejeitada` ou `encerrada` |
  | `rejeitada`, `encerrada`, `cancelada` (finais) | nenhum outro status |

  Repetir o status atual de uma candidatura `rejeitada` ou `encerrada` responde `200`. A empresa não pode definir `cancelada`: o cancelamento é do candidato, que ainda pode cancelar uma candidatura `rejeitada` e se candidatar novamente (isso cria um novo registro).

- **Respostas:**
  - `200 OK`: `{ "mensagem": "Status da candidatura atualizado." }`
  - `400 Bad Request`: `{ "erro": "Status inválido fornecido." }`
  - `403 Forbidden`: `{ "erro": "Sua empresa não possui permissão para alterar esta candidatura." }`
  - `404 Not Found`: `{ "erro": "Candidatura não encontrada." }`
  - `409 Conflict`:
    - `{ "erro": "Esta candidatura foi rejeitada e não pode mudar de status." }`
    - `{ "erro": "Esta candidatura foi encerrada e não pode mudar de status." }`
    - `{ "erro": "Esta candidatura foi cancelada pelo candidato e não pode ser reaberta." }`