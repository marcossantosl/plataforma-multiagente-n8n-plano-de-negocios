# Plataforma multiagente para incubação de ideias de negócio (n8n)

Plataforma conversacional construída no **n8n** em que vários **agentes de IA especializados** acompanham um estudante universitário desde a definição do seu perfil empreendedor até a geração de um **plano de negócios completo**, no modelo do Sebrae.

Projeto desenvolvido no estágio obrigatório (180 h) do curso de Tecnologias da Informação e Comunicação da UFSC, Campus Araranguá.

## O que a plataforma faz

1. Entrevista o estudante para levantar perfil, interesses e recursos.
2. Recomenda ideias a partir de um banco de ideias (curadoria).
3. Aprofunda a ideia escolhida e gera análise e Canvas preliminar.
4. Faz as análises de mercado, operacional e financeira (os cálculos financeiros são determinísticos, em código).
5. Monta a estratégia, revisa, consolida e avalia o plano final.
6. Entrega o plano no chat, com download em **PDF** e **Markdown**.
7. Gera **pílulas de conhecimento** (PPTX) sobre as lacunas identificadas no estudante.

## Arquitetura

```
Chat ─► Roteador de Estágio (código JS) ─► Switch por etapa
          ▲                                     │
          └── estado da conversa (Data Table) ◄─┘
Etapas:
 1 Entrevista inicial ─► 2 Curadoria ─► 3 Entrevista aprofundada
 ─► 4 Análise da ideia ─► 5 Canvas ─► 6 Nivelamento / Mercado / Operacional / Financeiro
 ─► 7 Estratégico ─► Revisor ─► Consolidadores A e B + Sumário executivo ─► Avaliador
 ─► Pílulas de conhecimento
```

No n8n, cada mensagem do chat inicia uma **nova execução**. Para a conversa não voltar ao início, a plataforma funciona como uma **máquina de estados**: o estado de cada conversa fica numa *Data Table*, um nó de código decide a etapa atual e todos os caminhos terminam numa saída única.

| Camada | Responsabilidade |
|---|---|
| Agentes de IA | interpretar a conversa, analisar e redigir |
| Nós de código (JavaScript) | controlar o fluxo, guardar o estado, validar o JSON dos modelos, fazer os cálculos e montar os documentos |
| Data Table `estado_chat` | persistência do estado por conversa |

- Versão atual do workflow: **v6**, com 98 nós
- Modelos: Gemini (maioria dos agentes) e Groq `gpt-oss-120b` (entrevistador inicial)

## Estrutura da pasta

| Pasta | Conteúdo |
|---|---|
| `workflow/` | `plataforma-multiagente-incubacao-de-ideias-v6.json`: workflow exportado do n8n (v6, 98 nós) |
| `docker/` | `Dockerfile` e `docker-compose.yml` para subir o n8n com o `pptxgenjs` (geração dos PPTX) |
| `ferramentas/gerador-docx/` | script Node.js (`docx`) que gera documentos Word já formatados em ABNT |

## Como executar

```bash
cd docker
docker compose up -d --build
# n8n disponível em http://localhost:5678
```

1. No n8n, importe `workflow/plataforma-multiagente-incubacao-de-ideias-v6.json` (*Workflows ▸ Import from File*).
2. Cadastre as credenciais das APIs de IA (Google Gemini e Groq) e associe aos nós de modelo; o JSON exportado não traz as chaves.
3. Crie a Data Table `estado_chat`.
4. Ative o workflow e abra o chat.

O `docker-compose.yml` libera o pacote externo nos nós de código com `NODE_FUNCTION_ALLOW_EXTERNAL=pptxgenjs`.

### Gerador de DOCX (opcional)

```bash
cd ferramentas/gerador-docx
npm install
node gerar.js
```

## Outros projetos

- [automacoes-rpa-uipath](https://github.com/SEU-USUARIO/automacoes-rpa-uipath): robôs RPA para rotinas de TI (backup de switches, reboot de APs e chamados no GLPI).
