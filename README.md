# Plataforma multiagente para incubação de ideias de negócio

> Sistema conversacional construído no **n8n** em que **16 agentes de IA especializados**, coordenados por **28 nós de código JavaScript**, conduzem um estudante universitário desde a definição do seu perfil empreendedor até um **plano de negócios completo**, no modelo do Sebrae, com download em PDF e Markdown e uma trilha de microlearning personalizada.

![n8n](https://img.shields.io/badge/n8n-workflow-EA4B71) ![JavaScript](https://img.shields.io/badge/JavaScript-code%20nodes-F7DF1E) ![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4) ![Groq](https://img.shields.io/badge/Groq-gpt--oss--120b-F55036) ![Docker](https://img.shields.io/badge/Docker-compose-2496ED)

Projeto desenvolvido no estágio obrigatório (180 h) do curso de Tecnologias da Informação e Comunicação da **UFSC, Campus Araranguá**.

---

## Sumário

- [Visão geral](#visão-geral)
- [Destaques técnicos](#destaques-técnicos)
- [Arquitetura](#arquitetura)
- [As 7 etapas](#as-7-etapas)
- [Os agentes](#os-agentes)
- [Decisões de engenharia](#decisões-de-engenharia)
- [Ramos auxiliares](#ramos-auxiliares)
- [Comandos do chat](#comandos-do-chat)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como executar](#como-executar)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

---

## Visão geral

Quem quer empreender pela primeira vez costuma travar em duas perguntas: *qual negócio combina comigo?* e *como monto um plano de negócios que se sustente?* A plataforma responde às duas em uma única conversa:

1. **Entende o perfil** do estudante: investimento, tempo, competências, interesses, localização e tolerância a risco.
2. **Recomenda ideias** compatíveis a partir de um banco de ideias.
3. **Aprofunda a ideia escolhida** com uma entrevista estruturada (26 campos do plano).
4. **Dá um parecer** sobre a ideia (*boa*, *boa com ressalvas* ou *arriscada*) e deixa o usuário decidir entre seguir, ajustar ou trocar.
5. **Constrói o Business Model Canvas** junto com o usuário, com versionamento das alterações.
6. Roda os **especialistas** (nivelamento, mercado, operacional e financeiro) e mostra uma **prévia** para revisão.
7. Gera o **plano final** com estratégia, revisão de qualidade, consolidação em 12 seções, sumário executivo e avaliação por rubrica.

Depois que o plano fica pronto, o estudante recebe **5 pílulas de conhecimento** (uma por dia, em PPTX) focadas nas lacunas que os agentes identificaram na conversa.

## Destaques técnicos

| | |
|---|---|
| **Máquina de estados sobre o n8n** | Cada mensagem do chat inicia uma execução nova. O estado da conversa é persistido numa *Data Table* e um roteador em código decide a etapa, de modo que etapas concluídas não rodam de novo. |
| **O LLM não faz contas** | O Agente Financeiro só organiza **premissas com origem**. Receita, margem, ponto de equilíbrio, lucratividade, rentabilidade e payback são calculados por **código determinístico**, em 3 cenários. |
| **Contratos JSON entre agentes** | Cada agente responde num formato JSON definido. Nós de código extraem, validam e repassam os dados, o que tolera respostas com texto em volta ou cercas de código. |
| **Rastreabilidade das informações** | Todo número e afirmação carrega a sua **origem** (`empreendedor`, `fonte_externa`, `calculo`, `premissa`, `estimativa`, `nao_informado`). Hipótese nunca vira fato. |
| **Dois níveis de controle de qualidade** | O **Revisor** barra o plano antes da redação (no máximo 2 ciclos de correção). O **Avaliador** atribui notas ao documento final por rubrica de 11 dimensões, sem ver o parecer do Revisor. |
| **Coerência entre agentes** | O volume de vendas é limitado automaticamente pelo menor valor entre o **SOM** (mercado) e a **capacidade operacional**, e o sistema registra alertas quando isso acontece. |
| **PDF sem bibliotecas** | O Markdown do plano é convertido em PDF A4 dentro de um nó de código e servido por webhook. |

## Arquitetura

```mermaid
flowchart TD
    A[Chat do n8n] --> B[Garantir Tabela]
    B --> C[Ler Estado<br/>Data Table estado_chat]
    C --> D{{Roteador de Estágio<br/>código JS}}
    D --> E{Switch Estágio}

    E -->|comando| CMD[reset · estado · ver plano]
    E -->|inicial| E1[1 · Entrevista Inicial]
    E -->|curadoria| E2[2 · Curadoria de Ideias]
    E -->|aprofundada| E3[3 · Entrevista Aprofundada]
    E -->|análise| E4[4 · Análise da Ideia]
    E -->|canvas| E5[5 · Canvas Preliminar]
    E -->|pós-canvas| E6[6 · Especialistas + Prévia]
    E -->|revisão| E7[7 · Plano Final]

    E1 -. concluída .-> E2
    E2 -. ideia escolhida .-> E3
    E3 -. resumo pronto .-> E4
    E4 -. seguir .-> E5
    E4 -. ajustar .-> E3
    E4 -. trocar .-> E2
    E5 -. confirmar .-> E6
    E6 -. continuar .-> E7
    E7 -. reprovado pelo Revisor .-> E6

    CMD & E1 & E2 & E3 & E4 & E5 & E6 & E7 --> S[Montar Saída]
    S --> T[Salvar Estado<br/>upsert na Data Table]
    T --> U[Resposta no Chat]
```

**Saída única:** todos os caminhos terminam em `Montar Saída → Salvar Estado → Resposta Chat`. Assim o estado é sempre gravado num único ponto, e o chat sempre recebe uma resposta, inclusive em caso de erro (há uma saída *fallback* no Switch).

### Divisão de responsabilidades

| Camada | O que faz |
|---|---|
| **Agentes de IA** (Gemini / Groq) | Conversar, interpretar, analisar e redigir |
| **Nós de código** (JavaScript) | Rotear, guardar o estado, validar o JSON dos modelos, calcular as finanças, montar tabelas e documentos, gerar PDF e PPTX |
| **Data Table `estado_chat`** | Uma linha por conversa: `chave` (sessionId), `dados` (JSON completo do estado) e `resposta` |
| **Memórias isoladas** | Cada agente conversacional tem sua própria memória (`<sessão>_inicial`, `_curadoria`, `_aprofundada`, `_analise<n>`...), que é zerada quando o usuário volta de etapa ou troca de ideia |

## As 7 etapas

| # | Etapa | Tipo | Saída gravada no estado |
|---|---|---|---|
| 1 | **Entrevista inicial** | Conversa | `perfil`: investimento, tempo, recursos, competências, interesses, localização, objetivo de renda, risco, restrições |
| 2 | **Curadoria de ideias** | Conversa | `escolha`: a ideia confirmada, depois de um pré-filtro em código sobre o banco de 50 ideias |
| 3 | **Entrevista aprofundada** | Conversa | `resumo_aprofundado`: os 26 campos do plano (produto, público, concorrência, preço, custos...) |
| 4 | **Análise da ideia** | Conversa | `analise_ideia`: parecer *boa / com ressalvas / arriscada* e a decisão **seguir / ajustar / trocar** |
| 5 | **Canvas preliminar** | Conversa | `canvas`: Business Model Canvas (9 blocos, Osterwalder & Pigneur), com `canvas_versao` e log de alterações |
| 6 | **Especialistas + prévia** | Automático | `nivelamento`, `mercado`, `operacional`, `financeiro` e os cálculos. Termina num **ponto de parada**: o usuário revisa a prévia, corrige ou escreve *continuar* |
| 7 | **Plano final** | Automático | `plano_documento` (Markdown), `avaliacao` e `pilulas` |

### Pipeline da Etapa 7

```
Estratégico ─► Revisor ─┬─ reprovado ─► volta ao ponto de parada com as perguntas do Revisor
                        │               (no máximo 2 ciclos; depois segue "com pendências")
                        └─ aprovado ─► Preparar Tabelas Financeiras (código)
                                       ─► Consolidador A (seções 2 a 5)
                                       ─► Consolidador B (seções 6 a 12 + anexo Canvas)
                                       ─► Sumário Executivo (escrito por último)
                                       ─► Montar Plano (código: junta as partes e insere as tabelas)
                                       ─► Avaliador (rubrica) ─► Pílulas de conhecimento
```

## Os agentes

| Agente | Modelo | Memória | Papel |
|---|---|---|---|
| Entrevistador Inicial | Groq `gpt-oss-120b` | ✔ | Coleta o perfil, com no máximo 2 perguntas por vez |
| Curador de Ideias | Gemini | ✔ | Recupera e apresenta ideias compatíveis, sem escolher pelo usuário |
| Entrevistador Aprofundado | Gemini | ✔ | Entrevista estruturada no roteiro do Sebrae |
| Análise da Ideia | Gemini | ✔ | Parecer de compatibilidade com o perfil e orientação da decisão |
| Canvas Preliminar | Gemini | ✔ | Constrói e edita o Business Model Canvas com o usuário |
| Nivelamento de Conhecimento | Gemini | — | Identifica lacunas de conhecimento a partir de **evidências da conversa** |
| Mercado | Gemini | — | Público, concorrência, tendências e **TAM/SAM/SOM** com método e premissas |
| Operacional e RH | Gemini | — | Processos, estrutura, equipe e **capacidade mensal** com o cálculo mostrado |
| Financeiro | Gemini | — | Organiza premissas numéricas com origem (não calcula) |
| Estratégico | Gemini | — | Integra as análises: SWOT/TOWS com evidência, riscos e plano de ação |
| Revisor | Gemini | — | Controle de qualidade: lacunas, contradições e números sem origem |
| Consolidador A | Gemini | — | Redige as seções 2 a 5 do plano |
| Consolidador B | Gemini | — | Redige as seções 6 a 12 e o anexo |
| Sumário Executivo | Gemini | — | Escrito a partir do documento pronto, com os números-chave exatos |
| Avaliador | Gemini | — | Notas de 0 a 10 em 11 dimensões, com evidência. A nota geral é calculada em código |
| Pílula de Conhecimento | Gemini | — | Currículo de 5 pílulas progressivas de microlearning |

## Decisões de engenharia

**1. Máquina de estados em vez de fluxo linear.**
No n8n, cada mensagem do chat dispara uma execução nova a partir do gatilho. Num fluxo linear, as etapas já concluídas rodariam outra vez a cada mensagem. A solução foi o `Roteador de Estágio`: ele lê o estado da conversa e envia a mensagem direto para a etapa atual. Quando uma etapa termina, a próxima começa **na mesma mensagem**, pelos `If ... concluída`.

**2. Cálculo financeiro determinístico.**
LLMs erram contas e "arredondam" resultados. Por isso o `Calcular Financeiro` aplica sempre as mesmas fórmulas, por mês e por cenário (pessimista, base e otimista):

| Indicador | Fórmula |
|---|---|
| Receita | preço × volume |
| Margem de contribuição | (preço − custo variável unitário) × volume |
| Resultado | margem de contribuição − custos fixos |
| Ponto de equilíbrio | custos fixos ÷ margem de contribuição unitária |
| Lucratividade | resultado ÷ receita |
| Rentabilidade | resultado ÷ investimento total |
| Payback | investimento total ÷ resultado (meses) |

O mesmo nó entende números em formato brasileiro (`R$ 1.500,00`), limita o volume pelo SOM e pela capacidade operacional e gera alertas de inconsistência. As tabelas financeiras do documento também são montadas em código (`Preparar Tabelas Financeiras`): o LLM só escreve a análise em volta e deixa marcadores `[[TABELA_...]]`, que o `Montar Plano` substitui pelas tabelas.

**3. Contratos JSON e extração tolerante.**
Cada agente devolve um JSON com campos definidos no prompt. Uma função `extrairJson` padrão remove cercas ```` ```json ````, localiza o objeto e faz o parse. Se o modelo responder fora do formato, o fluxo continua e devolve uma mensagem de erro clara, em vez de quebrar.

**4. Plano longo dividido entre agentes.**
Um único agente produzia um plano raso por causa do limite de saída. O documento foi dividido entre o Consolidador A (seções 2 a 5) e o Consolidador B (seções 6 a 12), com até 12 000 tokens de saída cada. O Sumário Executivo é escrito **por último**, a partir do texto pronto, para não trazer informação que não está no plano.

**5. Voltar atrás sem contaminar a conversa.**
Na Etapa 4, *ajustar* abre uma memória nova só para o analista (`rodada_analise`), e *trocar* apaga o histórico e as memórias da ideia antiga (`rodada`), mantendo o perfil. Isso evita que o agente "lembre" de uma ideia descartada.

## Ramos auxiliares

| Ramo | Gatilho | O que faz |
|---|---|---|
| **Download do plano** | Webhook `GET /webhook/plano-negocio?sessao=<id>&formato=pdf\|md` | Lê o plano da Data Table, converte o Markdown em PDF A4 (sem bibliotecas) ou devolve o `.md` |
| **Pílulas diárias** | Agendamento (todo dia às 6h) | Percorre as conversas finalizadas, seleciona a próxima pílula, avança o contador e gera um **PPTX de 6 slides** (capa, objetivo, conceito, na prática, teste rápido e ação de hoje) com `pptxgenjs` |

## Comandos do chat

| Comando | Efeito |
|---|---|
| `reset` | Zera o estado e começa uma nova rodada, com memórias novas |
| `estado` | Mostra um resumo do estado salvo (etapa, versão do Canvas, revisões, nota do avaliador...) |
| `ver plano` | Mostra o plano final e os links de download |
| `ver previa` | No ponto de parada da Etapa 6, mostra de novo a prévia |
| `continuar` | No ponto de parada, segue para o plano final |

## Estrutura do repositório

```
.
├── workflow/
│   └── plataforma-multiagente-incubacao-de-ideias-v6.json   # workflow completo (98 nós)
├── docker/
│   ├── Dockerfile            # imagem do n8n + pptxgenjs
│   └── docker-compose.yml    # n8n na porta 5678, fuso America/Sao_Paulo
└── ferramentas/
    └── gerador-docx/         # script Node.js que gera documentos Word formatados em ABNT
```

### Números do workflow (v6)

| Item | Quantidade |
|---|---|
| Nós no total | 98 |
| Agentes de IA | 16 (5 conversacionais com memória + 11 cadeias) |
| Nós de código JavaScript | 28 |
| Modelos de linguagem | 16 (15 Gemini + 1 Groq) |
| Data Table | 1 (`estado_chat`) |
| Gatilhos | 3 (chat, webhook e agendamento) |
| Ideias no banco de demonstração | 50 |

## Como executar

**Pré-requisitos:** Docker e chaves de API do [Google AI Studio](https://aistudio.google.com/) (Gemini) e da [Groq](https://console.groq.com/).

```bash
cd docker
docker compose up -d --build
# n8n disponível em http://localhost:5678
```

1. No n8n, importe `workflow/plataforma-multiagente-incubacao-de-ideias-v6.json` (*Workflows ▸ Import from File*).
2. Cadastre as credenciais **Google Gemini (PaLM) API** e **Groq** e associe-as aos nós de modelo. O JSON exportado não traz as chaves.
3. Ative (publique) o workflow. A Data Table `estado_chat` é criada automaticamente na primeira mensagem.
4. Abra o chat do workflow e comece a conversa.

> O link de download do plano só funciona com o workflow **publicado** (URL de produção). Se os links aparecerem errados no chat, preencha a constante `URL_N8N` no nó *Roteador de Estágio*.
>
> O `docker-compose.yml` libera o `pptxgenjs` nos nós de código com `NODE_FUNCTION_ALLOW_EXTERNAL=pptxgenjs`.

## Limitações e próximos passos

- **Banco de ideias simulado:** as 50 ideias ficam num nó *Set*. O próximo passo é ligar um banco real com busca vetorial (RAG).
- **Envio das pílulas:** o PPTX é gerado, mas ainda não está ligado a um nó de e-mail. O `MODO_TESTE = true` em *Selecionar Pílula do Dia* deve ser trocado para `false` em produção.
- **Agente de Marketing:** previsto na arquitetura de 22 agentes, mas ainda não implementado. Hoje o marketing sai da entrevista e do Canvas.
- **Fontes externas:** os agentes não fazem busca na web. Estimativas de mercado ficam marcadas como premissas a validar.

---

## Outros projetos

- [automacoes-rpa-uipath](https://github.com/marcossantosl/automacoes-rpa-uipath): robôs RPA para rotinas de TI (backup de switches, reboot de APs e chamados no GLPI).
