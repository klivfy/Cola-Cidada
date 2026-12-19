# Estudo: orçamento de cada instância dos três Poderes

Data: 19/12/2026. Estado: estudo, sem implementação. Objetivo: mostrar ao eleitor quanto cada instância do Executivo, do Legislativo e do Judiciário tem autorizado para gastar e quanto de fato gastou, usando só canais oficiais, com fonte, período e cobertura ao lado de cada número (padrão do M11).

## 1. Resumo

- O app já mostra **o total do ente** (receita e despesa empenhada, liquidada e paga, RREO Anexo 01, ao vivo), **pessoal por Poder** (RGF Anexo 01, em `poderes.json`), **despesa por função** (DCA Anexo I-E), **emendas** (CGU), **CEAP/CEAPS** e **contratos do PNCP**. Falta o que responde à pergunta "quanto este Poder, este tribunal, esta casa recebeu e gastou?": **dotação x execução por Poder e por órgão**.
- A melhor fonte única para estados e municípios é a **MSC orçamentária do Siconfi** (mesmo host que o app já usa, `apidatalake.tesouro.gov.br`): traz a dimensão `poder_orgao`, mensal, desde 2019. Para a União, o **SIOP** (SPARQL aberto, sem chave) dá dotação e execução por órgão e unidade orçamentária: Câmara (01000), Senado (02000), TCU (03000), STF (10000), STJ (11000), Justiça Militar (13000), Justiça Eleitoral (14000), Justiça do Trabalho (15000), CNJ (17000), Presidência (20000).
- **Portal da Transparência (CGU) via API exige chave** (`chave-api-dados`) e tem limite de taxa: não serve para consulta no navegador. Serve para scripts de geração no CI, com a chave em secret, e o download aberto (sem chave) continua sendo a opção preferida, como já é nas emendas.
- **Judiciário**: além do Siconfi e do SIOP, o CNJ publica o **Justiça em Números** (custo por tribunal, por habitante, força de trabalho), útil para contexto, e cada tribunal publica o Anexo II da Resolução CNJ 102 (execução mensal), só em PDF.
- Proposta: 5 fases. A Fase 0 (provas de conceito, sem tela) confirma CORS e conteúdo das fontes, que não puderam ser testadas desta sessão (rede restrita). A Fase 1 entrega dotação x pago por Poder em estados e capitais, reaproveitando `build-poderes.mjs` e a tela `#/poderes`.

## 2. O que o app já agrega (não repetir)

| Já existe | Fonte | Onde | O que mostra |
|---|---|---|---|
| Balanço orçamentário do ente | Siconfi RREO Anexo 01 (ao vivo) | `src/contas.js` `budgetSummary` | Receita prevista/arrecadada; despesa: dotação atualizada, empenhada, liquidada e paga do ente inteiro |
| Pessoal por Poder e LRF | Siconfi RGF Anexo 01 | `scripts/build-poderes.mjs` → `poderes.json`; `#/poderes`; Expo `poderes.tsx` | Despesa líquida com pessoal por Poder e órgão, % da RCL, uso do limite |
| Despesa por função | Siconfi DCA Anexo I-E | `poderes.json` (fase 2) | Legislativa, Judiciária, Essencial à Justiça etc. (função não é Poder, e a tela diz isso) |
| Pessoal dos órgãos federais | Siconfi RGF (ao vivo) | aba Contas | Câmara, Senado, STF, STJ, TST, TSE, STM, CNJ |
| Emendas parlamentares | CGU, download aberto | `build-emendas.mjs` → `emendas.json` | Empenhado e pago por autor e cidade |
| Cota parlamentar | Câmara (ao vivo), Senado (CEAPS gerado) | `api.js`, `ceaps.json` | Reembolsos, categorias, despesas grandes |
| Contratos das prefeituras | PNCP (ao vivo) | `contas.js` | Contratos recentes (M20) |

Lacunas que este estudo cobre:

1. Dotação x execução **por Poder** (hoje só existe para o ente inteiro ou só para pessoal).
2. Dotação x execução **por órgão federal** (orçamento da Câmara, do Senado, de cada tribunal superior, da Presidência).
3. **Composição** do gasto (pessoal, custeio, investimento; GND) por Poder.
4. **Série histórica** (N20) e comparação entre órgãos com a mesma métrica.
5. Indicadores do Judiciário em contexto (custo por habitante, por magistrado), com fonte do próprio CNJ.

## 3. Fontes avaliadas

Legenda de CORS: **sim** = já usado no navegador pelo app; **a verificar** = não testado (a rede desta sessão bloqueia os hosts oficiais; a Fase 0 testa); **não** = exige chave ou servidor. Como o app é estático (Cloudflare) e a CSP fecha o `connect-src`, fonte sem CORS só entra por script de geração (JSON estático em `src/data`).

### 3.1 Siconfi: MSC orçamentária (recomendada para estados e municípios)

- **Cobertura:** União, 27 UFs e municípios que entregam a matriz (LRF art. 51). Dimensão `poder_orgao` (PO) separa Executivo, Legislativo (Assembleia, Câmara Municipal, TCE/TCM) e Judiciário (TJ, TRE etc. quando estaduais), além de MP e Defensoria.
- **Granularidade:** mensal (`me_referencia`), conta contábil do PCASP classes 5 e 6 (os estágios dotação inicial, créditos, empenhado, liquidado e pago são contas distintas), função/subfunção, natureza da despesa (GND), fonte de recursos.
- **Atualização:** mensal, base atualizada diariamente; série desde jan/2019. Matriz de encerramento (MSCE) fecha o ano.
- **Formato/API:** REST JSON no mesmo host do app (`/ords/siconfi/tt/msc_orcamentaria`, a confirmar na Fase 0), paginação por `offset` (5.000 itens), sem chave.
- **Licença:** dados públicos do Tesouro, Lei de Acesso à Informação e LRF; uso livre com citação da fonte.
- **Limites:** sem limite documentado; o volume por ente/mês é grande (dezenas de milhares de linhas). Não é viável ao vivo: gerar no CI e guardar só agregados.
- **CORS:** o host tem CORS (o app já usa, com o cuidado do `%20` e do `&origem=`); para a MSC, a verificar, mas irrelevante se for gerada no CI.
- **Confiabilidade:** alta na origem (dado declarado pelo próprio ente e validado pelo Tesouro), mas há entes que não entregam ou entregam com atraso, e a classificação de PO varia entre entes. Exige validação cruzada com o RREO (soma dos Poderes ≈ total do ente).

### 3.2 Siconfi: RREO e RGF (já em uso; ampliar anexos)

- **RREO Anexo 02** (despesa por função/subfunção, dotação x empenhado x liquidado) e **Anexo 01** já consultado. Bimestral, por ente, sem quebra por Poder.
- **RGF Anexo 01** já em uso. Quadrimestral, por Poder e órgão, só pessoal.
- Uso proposto: o RREO continua como **total de controle** para validar as somas por Poder vindas da MSC.

### 3.3 SIOP (Secretaria de Orçamento Federal): orçamento da União

- **Cobertura:** todo o orçamento fiscal e da seguridade da União, incluindo os três Poderes, MPU e DPU. Órgãos de interesse: 01000 Câmara, 02000 Senado, 03000 TCU, 10000 STF, 11000 STJ, 12000 Justiça Federal, 13000 Justiça Militar (STM), 14000 Justiça Eleitoral (TSE e TREs), 15000 Justiça do Trabalho (TST e TRTs), 16000 Justiça do DF, 17000 CNJ, 20000 Presidência da República, 34000 MPU. As unidades orçamentárias (UO) separam o tribunal superior dos regionais (ex.: 14101 TSE, 15101 TST, 17101 CNJ). Códigos a conferir no próprio SIOP na Fase 0.
- **Granularidade:** PLOA, LOA (dotação inicial), LOA + créditos (dotação atualizada), empenhado, liquidado e pago, por órgão, UO, função, subfunção, programa, ação, GND, fonte, resultado primário.
- **Atualização:** diária para execução (espelha o SIAFI); anual para PLOA/LOA.
- **Formato/API:** endpoint SPARQL público `https://www1.siop.planejamento.gov.br/sparql/` (usado pelo pacote R `orcamentoBR` do CRAN), sem chave. Também há dados abertos em `orcamento.dados.gov.br` com dicionário de dados.
- **Licença:** dados abertos do governo federal.
- **Limites:** não documentados; consultas SPARQL agregadas são leves, as detalhadas são pesadas. Usar só no CI.
- **CORS:** a verificar; supor que não e gerar no CI.
- **Confiabilidade:** alta (fonte primária do orçamento federal). O certificado do servidor já teve problemas (o pacote R oferece opção para ignorá-lo); o script deve falhar de forma visível, nunca desativar TLS.

### 3.4 Portal da Transparência (CGU)

- **Cobertura:** execução da despesa federal (por órgão, função, programa, favorecido), servidores e remuneração, viagens, cartão corporativo, transferências a estados e municípios, emendas.
- **Formato:** API REST (`api.portaldatransparencia.gov.br/api-de-dados/...`) com cadastro e chave no cabeçalho `chave-api-dados`; e downloads abertos em CSV (`portaldatransparencia.gov.br/download-de-dados/despesas`), sem chave.
- **Limites:** a API aplica limite por minuto (clientes publicados usam 90 req/min em horário comercial). A chave é pessoal: não pode ir para o navegador.
- **CORS:** não utilizável no navegador (chave). Só CI.
- **Uso proposto:** download aberto de despesas por órgão para conferir o SIOP e para dados que o SIOP não tem (cartão corporativo da Presidência, viagens). Mesmo padrão de `build-emendas.mjs`.
- **Confiabilidade:** alta; o próprio portal avisa que órgãos fora do SIAFI (empresas estatais independentes) não aparecem.

### 3.5 Tesouro Transparente (CKAN)

- **Cobertura:** conjuntos do Tesouro (MSC em arquivos, RREO/RGF consolidados, Despesas e Transferências, dívida).
- **Formato:** CKAN com arquivos CSV/ZIP e API de metadados. Útil para carga histórica em lote (2019 em diante) sem paginar a API do Siconfi.
- **CORS:** a verificar; uso previsto só no CI.

### 3.6 Câmara e Senado (dados abertos)

- **Já em uso:** CEAP (Câmara, ao vivo) e CEAPS (Senado, gerado).
- **Verba de gabinete e remuneração:** a Câmara publica a verba de gabinete por deputado na página de transparência, e o Senado publica remuneração de servidores e gastos de gabinete no portal de transparência dele. Não há endpoint documentado na API v2 da Câmara para verba de gabinete; a Fase 0 confirma se existe arquivo aberto. Se não existir, fica fora (regra: sem fonte implementada, não aparece).
- **Orçamento da casa:** vem do SIOP (órgãos 01000 e 02000), não das APIs das casas.

### 3.7 Judiciário (CNJ e tribunais)

- **Justiça em Números (CNJ):** relatório anual com base de dados aberta e painel. Traz despesa total, despesa com pessoal, custo por habitante, força de trabalho e produtividade por tribunal. Anual, com um ano de defasagem. Formato: painel e base para download (a confirmar o formato exato e a licença na Fase 0). Excelente para contexto ("custo por habitante"), não para execução mensal.
- **Anexo II da Resolução CNJ 102/2009:** cada órgão publica mensalmente dotação, empenhado, liquidado e pago por UO, ação e GND (o CNJ publica o seu em PDF, com origem no Tesouro Gerencial). Fonte oficial, mas em PDF e espalhada por ~90 tribunais: não vale extrair. Para tribunais federais, o SIOP traz o mesmo dado estruturado; para TJs, a MSC (PO do Judiciário estadual).
- **CORS:** não se aplica (geração no CI).

### 3.8 Tribunais de Contas estaduais e municipais

- Alguns TCEs têm portais com dados de todos os municípios do estado (ex.: TCE-SP, Portal da Transparência Municipal; TCE-RS; TCE-PE, Tome Conta). Cada um tem formato, cobertura e termos próprios.
- **Recomendação:** não integrar agora. O Siconfi já cobre os mesmos municípios com padrão nacional. TCE fica como fonte de conferência pontual e possível fase futura para municípios que não entregam ao Siconfi.

### 3.9 Quadro-resumo

| Fonte | Esferas | Por Poder/órgão | Dotação x execução | Periodicidade | Chave | Navegador | Recomendação |
|---|---|---|---|---|---|---|---|
| Siconfi MSC orçamentária | U, E, M | Sim (PO) | Sim | Mensal | Não | A verificar (usar CI) | **Principal para E e M** |
| Siconfi RREO/RGF | U, E, M | RGF sim (pessoal) | RREO sim (ente) | Bi/quadrimestral | Não | Sim | Total de controle; manter |
| SIOP SPARQL | U | Sim (órgão, UO) | Sim | Diária | Não | A verificar (usar CI) | **Principal para União** |
| Portal da Transparência (API) | U | Sim | Execução | Diária | **Sim** | Não | Só CI, conferência |
| Portal da Transparência (download) | U | Sim | Execução | Mensal | Não | Não (arquivo) | CI, complemento |
| Tesouro Transparente | U, E, M | Depende | Depende | Mensal/anual | Não | A verificar | Carga histórica |
| CNJ Justiça em Números | Judiciário | Sim (tribunal) | Despesa realizada | Anual | Não | Não (arquivo) | Contexto do Judiciário |
| CNJ Res. 102 Anexo II | Judiciário | Sim | Sim | Mensal | Não | Não (PDF) | Não extrair |
| TCEs | M (por UF) | Varia | Varia | Varia | Varia | Varia | Fora por ora |

## 4. Modelo de dados

Um arquivo por esfera, gerado no CI, no mesmo espírito de `poderes.json` (pequeno, versionado, validado contra a versão anterior):

- `src/data/orcamento-uniao.json` (SIOP, ~50 KB): órgãos e UOs federais.
- `src/data/orcamento/{uf}.json` (MSC, particionado por UF como `states/`): governo estadual, capital e cidades-polo, carregado sob demanda.

Formato de cada registro (mesmo para todas as esferas):

```json
{
  "chave": "uniao:10000",
  "ente": { "tipo": "uniao", "ibge": 1, "nome": "União" },
  "poder": "J",
  "orgao": { "codigo": "10000", "nome": "Supremo Tribunal Federal", "uo": "10101" },
  "ano": 2026,
  "competencia": "2026-11",
  "valores": {
    "dotacaoInicial": 0,
    "dotacaoAtualizada": 0,
    "empenhado": 0,
    "liquidado": 0,
    "pago": 0,
    "restosPagos": 0
  },
  "porGrupo": { "pessoal": {}, "custeio": {}, "investimento": {}, "outros": {} },
  "serie": [{ "ano": 2022, "dotacaoAtualizada": 0, "pago": 0 }],
  "fonte": {
    "nome": "SIOP (Secretaria de Orçamento Federal)",
    "url": "https://www1.siop.planejamento.gov.br/",
    "consultadoEm": "2026-12-19",
    "cobertura": "Orçamentos fiscal e da seguridade; não inclui estatais independentes",
    "limitacoes": ["Valores nominais, sem correção pela inflação"]
  }
}
```

Regras:

- `null` quando a fonte não traz o valor; nunca `0` (padrão do M11).
- Valores em reais nominais; correção pela inflação só com índice oficial (IPCA do IBGE) e rótulo explícito, numa fase posterior (N20).
- `poder` usa os mesmos códigos de `poderes.json` (`E`, `L`, `J`), mais `M` (Ministério Público) e `D` (Defensoria) quando a fonte separar, para não esconder esses órgãos dentro de um Poder.
- Mapeamento órgão ↔ tela num arquivo à parte (`scripts/orcamento-orgaos.json`), revisado à mão, como já é feito com `magistrados-fontes.json`.

## 5. Métricas

Todas com a mesma competência entre órgãos comparados; se a competência for diferente, a tela diz qual é a de cada um.

1. **Execução da dotação:** `pago / dotaçãoAtualizada` e `empenhado / dotaçãoAtualizada`, no acumulado do ano. Mostrar junto a fração do ano decorrida (ex.: novembro = 11/12), porque 80% pago em novembro é normal.
2. **Variação da dotação:** `dotaçãoAtualizada / dotaçãoInicial` (créditos adicionais no ano).
3. **Composição:** pessoal, custeio, investimento (GND 1, 3, 4) como % do pago.
4. **Pessoal vs LRF:** já existe (RGF). Ligar a tela nova à existente, sem recalcular.
5. **Restos a pagar pagos no ano:** separados, para não inflar a execução do exercício.
6. **Comparação entre órgãos:** só com métricas relativas (percentual de execução, composição, variação anual) e, no Judiciário, custo por habitante do CNJ. Valor absoluto entre órgãos de tamanhos diferentes não entra em ranking.
7. **Série histórica:** pago nominal dos últimos 5 anos; a versão corrigida pelo IPCA fica para N20.

Fora do escopo: "eficiência", "desperdício", notas ou selos. Execução baixa pode ser contingenciamento, e alta pode ser despesa obrigatória: a tela não julga.

## 6. Exibição (web e Expo)

- **Web:** a tela `#/poderes` ganha a aba "Orçamento" ao lado de "Pessoal (LRF)" e "Por função". Cada Poder mostra dotação atualizada, empenhado e pago, barra de execução com marca da fração do ano, e composição por grupo. Os órgãos federais (Câmara, Senado, STF, STJ, TST, TSE, STM, CNJ, Presidência) ganham o mesmo cartão na aba Contas, ao lado do gasto com pessoal que já existe.
- **Expo:** mesma estrutura na tela `poderes.tsx`, dados vindos de `sync-data.mjs`.
- **Procedência (M11):** cada cartão leva fonte com link, competência ("acumulado até nov/2026"), data de geração do arquivo, cobertura e limitações. Tabelas com `caption` (padrão atual). Valores ausentes aparecem como "não informado pela fonte".
- **Acessibilidade:** barras com texto equivalente (percentual escrito), cores do DESIGN.md (âmbar só em alerta real, como o limite da LRF; execução baixa ou alta não é alerta).
- **Alertas (opcional, fase final):** avisar quem acompanha um órgão quando sai a nova competência. Não alertar por "execução alta/baixa".

## 7. Pipeline de coleta

1. `scripts/build-orcamento-uniao.mjs`: consulta o SIOP (SPARQL agregado por órgão, UO, GND e ano), grava `orcamento-uniao.json`.
2. `scripts/build-orcamento-entes.mjs`: lê a MSC orçamentária por ente e mês (ou o arquivo em lote do Tesouro Transparente), agrega por PO e GND, grava `src/data/orcamento/{uf}.json`. Reutiliza a lista de entes de `entes.json` e a lógica de paginação de `build-poderes.mjs`.
3. **Validação** (`scripts/validate-data.mjs`, novo bloco `orcamento`):
   - soma dos Poderes da MSC = despesa total do RREO Anexo 01 do mesmo período (tolerância de 1%; acima disso, o ente sai com aviso, não com número errado);
   - `pago ≤ liquidado ≤ empenhado`; `dotaçãoAtualizada > 0`;
   - pessoal da MSC próximo do RGF do mesmo Poder;
   - mínimo de entes e órgãos, e variação brusca contra a versão anterior (como já é feito com `poderes`).
4. **CI:** entra em `.github/workflows/atualizar-dados.yml` (dias 1 e 15), depois de `build-poderes.mjs`, antes de `validate-data.mjs` e `sync-data.mjs`. Sem chave na Fase 1 (SIOP e Siconfi são abertos). Se o Portal da Transparência via API for usado, a chave fica em secret do repositório e nunca no `dist/`.
5. **Publicação:** novos JSONs entram na lista de inclusão de `scripts/build-public.mjs`; o particionado por UF não entra no `APP_SHELL` do `sw.js` (carregado sob demanda). Nenhuma mudança na CSP, porque não há consulta nova ao vivo.
6. **Testes:** unitários para agregação e validação (fixtures pequenas reais, sem dados inventados); e2e e axe na aba nova, nos dois temas.

## 8. Riscos e cuidados

- **Dados inconsistentes:** entes que não entregam a MSC, PO classificado de forma diferente, reclassificação retroativa. Mitigação: validação contra o RREO, aviso por ente e omissão do valor quando a conferência falha.
- **Comparação injusta:** orçamento do Judiciário e do Legislativo inclui inativos e pensionistas em alguns entes e não em outros; órgãos têm missões e tamanhos diferentes. Mitigação: sem ranking por valor absoluto, métricas relativas, nota de método em cada tela.
- **Neutralidade política:** o produto não atribui intenção nem culpa. A copy descreve ("pagou 72% da dotação até novembro"), não qualifica ("gastou demais"). Mesmo tratamento para todos os partidos e Poderes. Os testes de `integrity-copy.test.mjs` ganham os termos novos.
- **Enquadramento sem sensacionalismo:** números grandes ganham contexto (por habitante, % da receita, fração do ano). Sem palavras como "rombo", "farra" ou "escândalo". Sem selos que imitem órgão oficial e sem "auditoria" ou "fiscalização" (regra já imposta por teste).
- **Papel do app:** dar ao eleitor informação verificável para cobrar quem o representa; o que fazer com ela é decisão de cada pessoa. O app não faz campanha nem pressão. Isso mantém o produto dentro dos princípios do `PRODUCT.md` (sem promessas, sem tom acusatório) e protege a credibilidade da fonte.
- **Mudança de fonte:** SIOP e Siconfi mudam endpoints e esquemas. Mitigação: validação no CI falha alto e mantém o arquivo anterior com data visível.
- **Volume:** MSC é pesada; guardar só agregados e particionar por UF.

## 9. Fases e esforço

Esforço: P (até 1 dia), M (2 a 4 dias), G (1 a 2 semanas).

| Fase | Entrega | Esforço | Depende de |
|---|---|---|---|
| **0. Provas de conceito** | Scripts descartáveis que confirmam: endpoint e contas da MSC orçamentária para 3 entes; consulta SPARQL do SIOP para os órgãos federais; CORS de cada host; formato e licença da base do Justiça em Números; existência de arquivo aberto de verba de gabinete. Resultado anotado neste documento. Precisa liberar na rede do ambiente de desenvolvimento os hosts `apidatalake.tesouro.gov.br`, `www1.siop.planejamento.gov.br`, `www.tesourotransparente.gov.br`, `portaldatransparencia.gov.br` e `www.cnj.jus.br`. | P | — |
| **1. União por órgão** | `build-orcamento-uniao.mjs` (SIOP), validação, cartão "Orçamento" na aba Contas dos órgãos federais (Câmara, Senado, STF, STJ, TST, TSE, STM, CNJ, Presidência), web e Expo. | M | Fase 0 |
| **2. Estados e capitais por Poder** | `build-orcamento-entes.mjs` (MSC), particionado por UF, validação contra RREO e RGF, aba "Orçamento" em `#/poderes` e no Expo. | G | Fase 0; Fase 1 para os componentes |
| **3. Composição e série histórica** | GND por Poder; série de 5 anos nominal; comparação entre estados com métricas relativas. Base para N20. | M | Fase 2 |
| **4. Contexto do Judiciário** | Indicadores do Justiça em Números (custo por habitante, despesa por tribunal) ao lado da execução; nota de método. | M | Fase 0 |
| **5. Cidades-polo e alertas** | Estender a MSC às 52 cidades-polo; alerta opcional de nova competência para órgãos acompanhados. | M | Fase 2 |

Ordem recomendada: 0 → 1 → 2. A Fase 1 é pequena, usa uma fonte só, cobre os órgãos que o app já mostra e prova o componente antes da Fase 2, que é a mais pesada.

## 10. Referências

- Metadados da MSC orçamentária (Tesouro Transparente): https://www.tesourotransparente.gov.br/ckan/dataset/c590d53d-c06b-4319-b81b-8762c89b6207
- Manual do Siconfi, Matriz de Saldos Contábeis: https://manualsiconfi.tesouro.gov.br/matriz-de-saldos-contabeis
- Regras gerais da MSC 2026 (Portaria STN 642): https://siconfi.tesouro.gov.br/siconfi/pages/public/arquivo/conteudo/2026_Anexo_I_Portaria_STN_642_Regras_Gerais_MSC.pdf
- Pacote `orcamentoBR` (CRAN), documentação do endpoint SPARQL do SIOP: https://cran.r-project.org/package=orcamentoBR
- Dicionário de dados do SIOP: https://orcamento.dados.gov.br/siopdoc/
- Portal da Transparência, download de dados de despesas: https://portaldatransparencia.gov.br/download-de-dados/despesas
- CNJ, Justiça em Números: https://www.cnj.jus.br/pesquisas-judiciarias/justica-em-numeros/
- CNJ, Anexo II da Resolução 102 (exemplo, nov/2023): https://www.cnj.jus.br/wp-content/uploads/2023/12/anexo2-11novembro2023.pdf
- TCE-SP, Portal da Transparência Municipal: https://tce.sp.gov.br/transparencia
