const fs = require('fs');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  WidthType,
  BorderStyle,
  PageBreak,
} = require('docx');

// --- CONSTANTES DE FORMATAÇÃO ABNT ---
const FONT = 'Times New Roman';
const COLOR_BLACK = '000000';

// Conversão para Twips e Half-Points
const CM_TO_TWIPS = 567; // 1 cm = 567 twips
const MARGIN_TOP = Math.round(3.0 * CM_TO_TWIPS); // 3,0 cm = 1701 twips
const MARGIN_LEFT = Math.round(3.0 * CM_TO_TWIPS); // 3,0 cm = 1701 twips
const MARGIN_BOTTOM = Math.round(2.0 * CM_TO_TWIPS); // 2,0 cm = 1134 twips
const MARGIN_RIGHT = Math.round(2.0 * CM_TO_TWIPS); // 2,0 cm = 1134 twips
const INDENT_FIRST_LINE = Math.round(1.25 * CM_TO_TWIPS); // 1,25 cm = 709 twips
const INDENT_NOTA_FOLHA = Math.round(8.0 * CM_TO_TWIPS); // 8,0 cm recuo da nota da folha de rosto

// Helpers para reutilização
function createTitleLine(text, options = {}) {
  const {
    align = AlignmentType.CENTER,
    spaceBefore = 0,
    spaceAfter = 0,
    bold = true,
    size = 24, // 12pt = 24 half-points
    uppercase = true,
  } = options;

  return new Paragraph({
    alignment: align,
    spacing: { before: spaceBefore, after: spaceAfter, line: 240 }, // Espaçamento simples
    children: [
      new TextRun({
        text: uppercase ? text.toUpperCase() : text,
        font: FONT,
        size: size,
        bold: bold,
        color: COLOR_BLACK,
      }),
    ],
  });
}

function createBodyParagraph(text, options = {}) {
  const { boldPrefix = null, indent = true } = options;
  const runs = [];

  if (boldPrefix) {
    runs.push(
      new TextRun({
        text: boldPrefix,
        font: FONT,
        size: 24, // 12pt
        bold: true,
        color: COLOR_BLACK,
      })
    );
  }

  runs.push(
    new TextRun({
      text: text,
      font: FONT,
      size: 24, // 12pt
      color: COLOR_BLACK,
    })
  );

  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 360, before: 0, after: 0 }, // 1,5 linha = 360 twips
    indent: indent ? { firstLine: INDENT_FIRST_LINE } : undefined,
    children: runs,
  });
}

function createBulletParagraph(text, boldPrefix = null) {
  const runs = [
    new TextRun({
      text: '• ',
      font: FONT,
      size: 24,
      color: COLOR_BLACK,
    }),
  ];

  if (boldPrefix) {
    runs.push(
      new TextRun({
        text: boldPrefix,
        font: FONT,
        size: 24,
        bold: true,
        color: COLOR_BLACK,
      })
    );
  }

  runs.push(
    new TextRun({
      text: text,
      font: FONT,
      size: 24,
      color: COLOR_BLACK,
    })
  );

  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 360, before: 0, after: 0 },
    indent: { left: INDENT_FIRST_LINE },
    children: runs,
  });
}

function createHeading1(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 360, after: 240, line: 360 }, // Espaço de 1 linha 1.5 antes/depois
    children: [
      new TextRun({
        text: text.toUpperCase(),
        font: FONT,
        size: 24, // 12pt
        bold: true,
        color: COLOR_BLACK,
      }),
    ],
  });
}

function createHeading2(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 240, after: 120, line: 360 },
    children: [
      new TextRun({
        text: text,
        font: FONT,
        size: 24, // 12pt
        bold: true,
        color: COLOR_BLACK,
      }),
    ],
  });
}

function createAgentHeading(name) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 240, after: 80, line: 360 },
    children: [
      new TextRun({
        text: name,
        font: FONT,
        size: 24,
        bold: true,
        color: COLOR_BLACK,
      }),
    ],
  });
}

function createLabelItalic(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 80, after: 40, line: 360 },
    indent: { firstLine: INDENT_FIRST_LINE },
    children: [
      new TextRun({
        text: text,
        font: FONT,
        size: 24,
        bold: true,
        italics: true,
        color: COLOR_BLACK,
      }),
    ],
  });
}

function createReferenceParagraph(autor, titulo, complemento) {
  return new Paragraph({
    alignment: AlignmentType.LEFT, // ABNT NBR 6023: Referências alinhadas à esquerda
    spacing: { line: 240, before: 0, after: 240 }, // Espaço simples interno, 1 espaço simples entre referências
    children: [
      new TextRun({ text: autor, font: FONT, size: 24, color: COLOR_BLACK }),
      new TextRun({ text: titulo, font: FONT, size: 24, bold: true, color: COLOR_BLACK }), // Título em negrito
      new TextRun({ text: complemento, font: FONT, size: 24, color: COLOR_BLACK }),
    ],
  });
}

// Borda padrão IBGE para tabelas ABNT (sem bordas verticais externas)
const borderIBGE = {
  top: { style: BorderStyle.SINGLE, size: 8, color: '000000' },
  bottom: { style: BorderStyle.SINGLE, size: 8, color: '000000' },
  left: { style: BorderStyle.NONE },
  right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
  insideVertical: { style: BorderStyle.NONE },
};

async function buildDocument() {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: MARGIN_TOP,
              left: MARGIN_LEFT,
              bottom: MARGIN_BOTTOM,
              right: MARGIN_RIGHT,
            },
          },
        },
        children: [
          // ==================== CAPA (NBR 14724) ====================
          createTitleLine('INSTITUIÇÃO DE ENSINO SUPERIOR', { spaceBefore: 0, spaceAfter: 2000 }),
          createTitleLine('NOME DO AUTOR DO TRABALHO', { spaceBefore: 0, spaceAfter: 3000 }),
          createTitleLine(
            'FUNDAMENTAÇÃO METODOLÓGICA:\nSISTEMA MULTIAGENTE PARA ELABORAÇÃO DE PLANOS DE NEGÓCIOS',
            { spaceBefore: 0, spaceAfter: 240, bold: true }
          ),
          createTitleLine(
            'Base teórica da estrutura do plano de negócios e justificativa de cada agente do sistema',
            { spaceBefore: 0, spaceAfter: 4000, bold: false, uppercase: false }
          ),
          createTitleLine('LOCAL\n2026', { spaceBefore: 0, spaceAfter: 0 }),

          new Paragraph({ children: [new PageBreak()] }),

          // ==================== FOLHA DE ROSTO (NBR 14724) ====================
          createTitleLine('NOME DO AUTOR DO TRABALHO', { spaceBefore: 0, spaceAfter: 3000 }),
          createTitleLine(
            'FUNDAMENTAÇÃO METODOLÓGICA:\nSISTEMA MULTIAGENTE PARA ELABORAÇÃO DE PLANOS DE NEGÓCIOS',
            { spaceBefore: 0, spaceAfter: 240, bold: true }
          ),
          createTitleLine(
            'Base teórica da estrutura do plano de negócios e justificativa de cada agente do sistema',
            { spaceBefore: 0, spaceAfter: 1500, bold: false, uppercase: false }
          ),

          // Nota de apresentação (Recuo de 8 cm da margem esquerda, fonte 10pt, espaçamento simples)
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { line: 240, before: 500, after: 2500 },
            indent: { left: INDENT_NOTA_FOLHA },
            children: [
              new TextRun({
                text: 'Trabalho acadêmico apresentado como requisito parcial para fundamentação teórica do sistema multiagente de elaboração de planos de negócios, estruturado com base nas metodologias da Small Business Administration (SBA) e do Sebrae.',
                font: FONT,
                size: 20, // 10pt
                color: COLOR_BLACK,
              }),
            ],
          }),

          createTitleLine('LOCAL\n2026', { spaceBefore: 0, spaceAfter: 0 }),

          new Paragraph({ children: [new PageBreak()] }),

          // ==================== SUMÁRIO (NBR 6027) ====================
          createTitleLine('SUMÁRIO', { spaceBefore: 0, spaceAfter: 480, bold: true }),

          ...[
            ['1 INTRODUÇÃO', '3'],
            ['2 FUNDAMENTOS DO PLANO DE NEGÓCIOS', '3'],
            ['  2.1 Definição e função', '3'],
            ['  2.2 Dois modelos difundidos: tradicional e enxuto (Lean Startup)', '3'],
            ['  2.3 A metodologia Sebrae no Brasil', '4'],
            ['  2.4 Convergência entre SBA e Sebrae', '4'],
            ['  2.5 Por que essa estrutura funciona', '5'],
            ['3 FRAMEWORKS ACADÊMICOS DE APOIO', '5'],
            ['  3.1 Business Model Canvas (Osterwalder & Pigneur)', '5'],
            ['  3.2 Matriz SWOT e Matriz TOWS', '5'],
            ['  3.3 Cinco Forças de Porter', '6'],
            ['  3.4 Mix de Marketing (4 Ps)', '6'],
            ['  3.5 Análise de Ponto de Equilíbrio (Breakeven)', '6'],
            ['  3.6 LLM-as-a-Judge e separação de papéis de avaliação', '6'],
            ['4 FUNDAMENTAÇÃO DE CADA AGENTE DO SISTEMA', '7'],
            ['5 CONSIDERAÇÕES FINAIS', '9'],
            ['6 REFERÊNCIAS', '10'],
          ].map(([title, page]) => {
            const isPrimary = !title.startsWith(' ');
            const dotsCount = Math.max(80 - title.length - page.length, 5);
            return new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { line: 360, before: 0, after: 40 },
              children: [
                new TextRun({
                  text: title,
                  font: FONT,
                  size: 24,
                  bold: isPrimary,
                  color: COLOR_BLACK,
                }),
                new TextRun({
                  text: ' ' + '.'.repeat(dotsCount) + ' ',
                  font: FONT,
                  size: 24,
                  color: COLOR_BLACK,
                }),
                new TextRun({
                  text: page,
                  font: FONT,
                  size: 24,
                  bold: isPrimary,
                  color: COLOR_BLACK,
                }),
              ],
            });
          }),

          new Paragraph({ children: [new PageBreak()] }),

          // ==================== CORPO TEXTUAL ====================

          // 1 INTRODUÇÃO
          createHeading1('1 INTRODUÇÃO'),
          createBodyParagraph(
            'Este documento reúne a fundamentação teórica e metodológica que sustenta a arquitetura de agentes do sistema de elaboração de planos de negócios. O objetivo é demonstrar que a estrutura adotada não é uma escolha arbitrária de engenharia de prompts, mas o resultado de aplicar, em cada agente, um framework ou uma seção de plano de negócios já consolidado e amplamente difundido — tanto no Brasil (metodologia do Sebrae) quanto internacionalmente (metodologia da Small Business Administration dos Estados Unidos, SBA).'
          ),
          createBodyParagraph(
            'A escolha de basear o sistema em duas referências institucionais, uma nacional e uma internacional, tem um propósito específico: mostrar que, apesar de terem sido desenvolvidas em contextos distintos, ambas convergem para praticamente as mesmas perguntas fundamentais que todo plano de negócios precisa responder. Essa convergência é o que dá robustez acadêmica à escolha de agentes do sistema — cada agente não foi inventado para preencher um espaço técnico, mas mapeado a partir de uma seção reconhecida da literatura de empreendedorismo.'
          ),

          // 2 FUNDAMENTOS
          createHeading1('2 FUNDAMENTOS DO PLANO DE NEGÓCIOS'),
          createHeading2('2.1 Definição e função'),
          createBodyParagraph(
            'Um plano de negócios é, antes de tudo, um instrumento de planejamento e gestão. A SBA descreve o plano de negócios como o roteiro que orienta o empreendedor em cada etapa da criação e da administração da empresa — ele estrutura o pensamento sobre os elementos-chave do negócio antes que decisões custosas sejam tomadas. O Sebrae, no Brasil, adota a mesma lógica: o plano de negócios existe para reduzir a incerteza da decisão empreendedora, organizando informações que, se levantadas de forma dispersa, dificilmente seriam cruzadas de maneira coerente.'
          ),
          createBodyParagraph(
            'Essa função dupla — planejamento interno e comunicação externa (para investidores, bancos, sócios) — é o motivo pelo qual a estrutura do plano de negócios não é livre. Cada seção corresponde a uma pergunta que um leitor externo inevitavelmente fará. Isso tem uma implicação direta para o sistema: um agente que "pula" uma dessas perguntas produz um plano com uma lacuna que qualquer avaliador experiente notaria — daí a necessidade dos Agentes Revisor e Avaliador descritos na Seção 4.'
          ),

          createHeading2('2.2 Dois modelos difundidos: tradicional e enxuto (Lean Startup)'),
          createBodyParagraph(
            'A literatura de planos de negócios reconhece, de forma consolidada, dois formatos: o plano tradicional e o plano enxuto (Lean Startup). A SBA descreve essa divisão de forma direta: o plano tradicional é detalhado, extenso, e é o que credores e investidores tradicionais costumam exigir; o plano enxuto é resumido, cabe em uma página, e é indicado quando o negócio ainda está sendo validado ou muda com frequência.'
          ),
          createBodyParagraph(
            'Essa divisão não é cosmética — ela reflete dois momentos diferentes da vida de um negócio. O plano enxuto (cujo formato mais difundido é o Business Model Canvas, de Osterwalder e Pigneur) serve para testar hipóteses rapidamente, antes de investir tempo em um documento completo. O plano tradicional serve para formalizar e comunicar um modelo que já foi validado. É exatamente essa diferença de momento que justifica, no sistema multiagente, a existência de um Agente de Canvas Preliminar rodando antes dos agentes de detalhamento (Mercado, Marketing, Financeiro etc.).'
          ),

          createHeading2('2.3 A metodologia Sebrae no Brasil'),
          createBodyParagraph(
            'O Sebrae é a referência institucional mais difundida no Brasil para orientação de pequenos negócios e empreendedorismo, sendo amplamente adotado por incubadoras universitárias, programas de extensão e disciplinas de empreendedorismo — o que o torna a referência natural para um projeto acadêmico brasileiro como este. A estrutura de plano de negócios do Sebrae segue essencialmente a mesma lógica do modelo tradicional descrito pela SBA: sumário executivo, descrição da empresa (missão, visão, produtos), análise de mercado, plano de marketing, plano operacional, plano financeiro e, quando aplicável, aspectos jurídicos e anexos.'
          ),

          createHeading2('2.4 Convergência entre SBA e Sebrae'),
          createBodyParagraph(
            'A tabela a seguir evidencia a correspondência entre o modelo tradicional (SBA), o modelo enxuto (SBA) e onde cada um se encaixa no sistema multiagente:'
          ),

          // Tabela 1 ABNT / IBGE
          new Paragraph({
            spacing: { before: 240, after: 80, line: 240 },
            children: [
              new TextRun({
                text: 'Tabela 1 – Comparativo entre o plano de negócios tradicional e o enxuto',
                font: FONT,
                size: 20, // 10pt
                bold: true,
                color: COLOR_BLACK,
              }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: borderIBGE,
            rows: [
              new TableRow({
                children: [
                  'Elemento',
                  'Plano de Negócios Tradicional (SBA / Sebrae)',
                  'Plano Enxuto / Lean (SBA) — Canvas',
                ].map(
                  (h) =>
                    new TableCell({
                      children: [
                        new Paragraph({
                          spacing: { line: 240, before: 40, after: 40 },
                          children: [
                            new TextRun({
                              text: h,
                              font: FONT,
                              size: 20,
                              bold: true,
                              color: COLOR_BLACK,
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              }),
              ...[
                ['Extensão', 'Dezenas de páginas, detalhado seção a seção', 'Uma página, formato de diagrama'],
                ['Quando usar', 'Buscar financiamento formal, apresentar a investidores/bancos', 'Validar rapidamente a ideia, negócio simples'],
                ['Seções centrais', 'Sumário executivo, descrição, mercado, marketing, financeiro', 'Proposta de valor, segmentos, canais, custos, receitas'],
                ['No sistema multiagente', 'Estrutura do documento final (Agente Consolidador)', 'Estrutura do Agente de Canvas Preliminar'],
              ].map(
                (row) =>
                  new TableRow({
                    children: row.map(
                      (c) =>
                        new TableCell({
                          children: [
                            new Paragraph({
                              spacing: { line: 240, before: 40, after: 40 },
                              children: [
                                new TextRun({
                                  text: c,
                                  font: FONT,
                                  size: 20,
                                  color: COLOR_BLACK,
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  })
              ),
            ],
          }),

          new Paragraph({
            spacing: { before: 80, after: 240, line: 240 },
            children: [
              new TextRun({
                text: 'Fonte: Elaborado pelo autor com base nas diretrizes da SBA e Sebrae.',
                font: FONT,
                size: 20, // 10pt
                color: COLOR_BLACK,
              }),
            ],
          }),

          createHeading2('2.5 Por que essa estrutura funciona'),
          createBodyParagraph('A robustez da estrutura tradicional vem de três características principais:'),
          createBulletParagraph(
            'cada seção cobre uma dimensão distinta do negócio, o que evita lacunas e repetição.',
            'Completude sem redundância: '
          ),
          createBulletParagraph(
            'a análise de mercado precede o marketing; o operacional precede o financeiro. Essa ordem define a execução dos agentes.',
            'Sequência lógica de dependência: '
          ),
          createBulletParagraph(
            'substituição da intuição por decisões baseadas em dados levantados de forma sistemática.',
            'Uso comprovado como ferramenta de decisão: '
          ),

          // 3 FRAMEWORKS
          createHeading1('3 FRAMEWORKS ACADÊMICOS DE APOIO'),
          createHeading2('3.1 Business Model Canvas (Osterwalder & Pigneur)'),
          createBodyParagraph(
            'O Canvas organiza o modelo em nove blocos fundamentais. No sistema, ele estrutura o Agente de Canvas Preliminar, cuja função é produzir hipóteses rápidas e validáveis antes do detalhamento extenso.'
          ),

          createHeading2('3.2 Matriz SWOT e Matriz TOWS'),
          createBodyParagraph(
            'A SWOT lista Forças, Fraquezas, Oportunidades e Ameaças. A Matriz TOWS (Weihrich) cruza esses quadrantes para gerar estratégias concretas. O Agente Estratégico gera ambas integradamente.'
          ),

          createHeading2('3.3 Cinco Forças de Porter'),
          createBodyParagraph(
            'O framework de Porter analisa rivalidade, fornecedores, clientes, novos entrantes e substitutos. O Agente de Mercado utiliza essa estrutura para qualificar a concorrência.'
          ),

          createHeading2('3.4 Mix de Marketing (4 Ps)'),
          createBodyParagraph(
            'O modelo dos 4 Ps (Produto, Preço, Praça, Promoção) de McCarthy padroniza a seção de marketing e vendas, garantindo insumos precisos para o planejamento financeiro.'
          ),

          createHeading2('3.5 Análise de Ponto de Equilíbrio (Breakeven)'),
          createBodyParagraph(
            'Calcula a receita necessária para cobrir custos totais (Custos Fixos ÷ Margem de Contribuição). O Agente Financeiro aplica esta fórmula gerando cenários pessimista, base e otimista.'
          ),

          createHeading2('3.6 LLM-as-a-Judge e separação de papéis de avaliação'),
          createBodyParagraph(
            'Separação entre Revisor (gatekeeper de conformidade) e Avaliador (atribuição de nota de qualidade independente), garantindo governança no fluxo multiagente.'
          ),

          // 4 FUNDAMENTAÇÃO DOS AGENTES
          createHeading1('4 FUNDAMENTAÇÃO DE CADA AGENTE DO SISTEMA'),
          createBodyParagraph(
            'A seguir, apresenta-se a justificativa detalhada de cada um dos agentes que integram a arquitetura do sistema:'
          ),

          ...[
            [
              'Agente Entrevistador',
              'Levantamento estruturado de requisitos (24 categorias).',
              'Fornece dados de entrada confiáveis de forma conversacional.',
              'Evita que agentes especializados trabalhem com dados incompletos ou inventados.',
            ],
            [
              'Agente de Canvas Preliminar',
              'Business Model Canvas (Osterwalder & Pigneur) e Lean Startup.',
              'Garante a validação do modelo de negócio antes do detalhamento extenso.',
              'Evita gastar tempo detalhando uma ideia sem coerência interna.',
            ],
            [
              'Agente de Descrição do Negócio',
              'Seção "Descrição da Empresa" (SBA / Sebrae).',
              'Define o problema, público e proposta de valor que guiarão o restante do plano.',
              'Evita missões/visões genéricas e desconectadas da realidade.',
            ],
            [
              'Agente de Mercado',
              'Pesquisa de Mercado (SBA), Cinco Forças de Porter e TAM/SAM/SOM.',
              'Mapeia a demanda real, concorrência e tamanho do mercado.',
              'Evita projeções de receita sem lastro no mercado real.',
            ],
            [
              'Agente de Marketing',
              'Mix de Marketing / 4 Ps (McCarthy).',
              'Estrutura estratégias claras de produto, preço, distribuição e promoção.',
              'Evita recomendações genéricas sem conexão com o público-alvo.',
            ],
            [
              'Agente Operacional e RH',
              'Organização e Gestão (SBA) e Plano Operacional (Sebrae).',
              'Define capacidade produtiva, processos e equipe necessários.',
              'Evita gargalos operacionais que inviabilizem o volume de vendas projetado.',
            ],
            [
              'Agente Financeiro',
              'Cálculo de Custos, Ponto de Equilíbrio (SBA) e Análise de Cenários.',
              'Demonstra a viabilidade financeira com números fundamentados.',
              'Evita apresentar uma única projeção otimista como se fosse certeza.',
            ],
            [
              'Agente Jurídico',
              'Estrutura Jurídica (SBA) e Legislação Brasileira (MEI, LTDA, LGPD).',
              'Identifica obrigações regulatórias e alerta sobre riscos legais.',
              'Evita orientações jurídicas inadequadas ou desatualizadas.',
            ],
            [
              'Agente Estratégico',
              'Matriz SWOT e Matriz TOWS (Weihrich).',
              'Checa a consistência cruzada entre todas as análises do plano.',
              'Evita contradições entre as diferentes seções do documento.',
            ],
            [
              'Agentes Revisor e Avaliador',
              'LLM-as-a-Judge com separação de papéis.',
              'Garante controle de qualidade rigoroso antes da entrega final.',
              'Evita erros gramaticais, lacunas de conteúdo e dados inconsistentes.',
            ],
            [
              'Agente Consolidador',
              'Estrutura de 9 seções do plano de negócios (SBA / Sebrae).',
              'Unifica todas as seções e redige o Sumário Executivo ao final.',
              'Evita um documento fragmentado e com terminologia inconsistente.',
            ],
          ].flatMap(([nome, base, porque, evita]) => [
            createAgentHeading(nome),
            createLabelItalic('Base teórica:'),
            createBodyParagraph(base, { indent: false }),
            createLabelItalic('Por que é necessário:'),
            createBodyParagraph(porque, { indent: false }),
            createLabelItalic('O que evita:'),
            createBodyParagraph(evita, { indent: false }),
          ]),

          // 5 CONSIDERAÇÕES FINAIS
          createHeading1('5 CONSIDERAÇÕES FINAIS'),
          createBodyParagraph(
            'A arquitetura de agentes apresentada não é uma decomposição arbitrária de tarefas — cada agente corresponde a uma seção reconhecida de metodologias consolidadas (Sebrae, SBA) ou a um framework reconhecido (Canvas, SWOT/TOWS, Porter, 4 Ps). Essa correspondência explícita confere rigor metodológico ao projeto.'
          ),

          // 6 REFERÊNCIAS
          createHeading1('6 REFERÊNCIAS'),
          createReferenceParagraph('McCARTHY, E. Jerome. ', 'Basic Marketing: A Managerial Approach. ', 'Homewood: Richard D. Irwin, 1960.'),
          createReferenceParagraph('OSTERWALDER, Alexander; PIGNEUR, Yves. ', 'Business Model Generation: inovação em modelos de negócios. ', 'Rio de Janeiro: Alta Books, 2011.'),
          createReferenceParagraph('PERIARD, Gustavo. ', 'Como Fazer Plano de Negócios. ', 'Blog Sobre Administração, 2018. E-book.'),
          createReferenceParagraph('PORTER, Michael E. ', 'Vantagem Competitiva: criando e sustentando um desempenho superior. ', 'Rio de Janeiro: Campus, 1989.'),
          createReferenceParagraph('RIES, Eric. ', 'A Startup Enxuta. ', 'Rio de Janeiro: Leya, 2012.'),
          createReferenceParagraph('SEBRAE. ', 'Como elaborar um plano de negócios. ', 'Brasília: SEBRAE, 2013. Disponível em: https://www.sebrae.com.br. Acesso em: 10 jan. 2026.'),
          createReferenceParagraph('U.S. SMALL BUSINESS ADMINISTRATION (SBA). ', 'Plan Your Business. ', 'Washington, D.C.: SBA, 2024. Disponível em: https://www.sba.gov/counseling/plan-your-business. Acesso em: 15 jan. 2026.'),
          createReferenceParagraph('WEIHRICH, Heinz. ', 'The TOWS matrix: A tool for situational analysis. ', 'Long Range Planning, v. 15, n. 2, p. 54-66, 1982.'),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync('fundamentacao-agentes-plano-negocios-abnt.docx', buffer);
  console.log('Documento DOCX gerado com sucesso nas normas ABNT!');
}

buildDocument();