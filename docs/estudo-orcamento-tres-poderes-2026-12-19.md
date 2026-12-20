# Estudo: orçamento de cada instância dos três Poderes

Data: 19/12/2026; Fase 0 concluída em 20/12/2026 (seção 11). Estado: estudo, sem implementação. Objetivo: mostrar ao eleitor quanto cada instância do Executivo, do Legislativo e do Judiciário tem autorizado para gastar e quanto de fato gastou, usando só canais oficiais, com fonte, período e cobertura ao lado de cada número (padrão do M11).

## 1. Resumo

- O app já mostra **o total do ente** (receita e despesa empenhada, liquidada e paga, RREO Anexo 01, ao vivo), **pessoal por Poder** (RGF Anexo 01, em `poderes.json`), **despesa por função** (DCA Anexo I-E), **emendas** (CGU), **CEAP/CEAPS** e **contratos do PNCP**. Falta o que responde à pergunta "quanto este Poder, este tribunal, esta casa recebeu e gastou?": **dotação x execução por Poder e por órgão**.
- A melhor fonte única para estados e municípios é a **MSC orçamentária do Siconfi** (mesmo host que o app já usa, `apidatalake.tesouro.gov.br`): traz a dimensão `poder_orgao`, mensal, desde 2019. Para a União, o **SIOP** (SPARQL aberto, sem chave) dá dotação e execução por órgão e unidade orçamentária: Câmara (01000), Senado (02000), TCU (03000), STF (10000), STJ (11000), Justiça Militar (13000), Justiça Eleitoral (14000), Justiça do Trabalho (15000), CNJ (17000), Presidência (20000).
- **Portal da Transparência (CGU) via API exige chave** (`chave-api-dados`) e tem limite de taxa: não serve para consulta no navegador. Serve para scripts de geração no CI, com a chave em secret, e o download aberto (sem chave) continua sendo a opção preferida, como já é nas emendas.
- **Judiciário**: além do Siconfi e do SIOP, o CNJ publica o **Justiça em Números** (custo por tribunal, por habitante, força de trabalho), útil para contexto, e cada tribunal publica o Anexo II da Resolução CNJ 102 (execução mensal), só em PDF.
- Proposta: 5 fases. A Fase 0 (provas de conceito, sem tela) foi feita em 20/12/2026 e confirmou endpoints, contas, CORS e formatos (seção 11). A Fase 1 entrega dotação x execução dos órgãos federais (SIOP) na aba Contas; a Fase 2 leva o mesmo a estados e capitais por Poder (MSC), reaproveitando `build-poderes.mjs` e a tela `#/poderes`.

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

Legenda de CORS: **sim** = o servidor devolve `Access-Control-Allow-Origin` para outra origem (testado na Fase 0); **não** = sem cabeçalho CORS, exige chave ou servidor. Como o app é estático (Cloudflare) e a CSP fecha o `connect-src`, fonte sem CORS só entra por script de geração (JSON estático em `src/data`).

### 3.1 Siconfi: MSC orçamentária (recomendada para estados e municípios)

- **Cobertura:** União, 27 UFs e municípios que entregam a matriz (LRF art. 51). Dimensão `poder_orgao` (PO) separa Executivo, Legislativo (Assembleia, Câmara Municipal, TCE/TCM) e Judiciário (TJ, TRE etc. quando estaduais), além de MP e Defensoria.
- **Granularidade:** mensal (`me_referencia`), conta contábil do PCASP classes 5 e 6 (os estágios dotação inicial, créditos, empenhado, liquidado e pago são contas distintas), função/subfunção, natureza da despesa (GND), fonte de recursos.
- **Atualização:** mensal, base atualizada diariamente; série desde jan/2019. Matriz de encerramento (MSCE) fecha o ano.
- **Formato/API:** REST JSON no mesmo host do app, `GET /ords/siconfi/tt/msc_orcamentaria?id_ente=&an_referencia=&me_referencia=&co_tipo_matriz=MSCC&classe_conta=5|6&id_tv=ending_balance` (confirmado na Fase 0), paginação por `offset` (5.000 itens por página, campo `hasMore`), sem chave. Contas e sinais na seção 11.2.
- **Licença:** dados públicos do Tesouro, Lei de Acesso à Informação e LRF; uso livre com citação da fonte.
- **Limites:** sem limite documentado; o volume por ente/mês é grande (dezenas de milhares de linhas). Não é viável ao vivo: gerar no CI e guardar só agregados.
- **CORS:** sim. A MSC devolveu `Access-Control-Allow-Origin` com a origem de quem pediu (Fase 0). Vale o cuidado que o app já tem: a CDN guarda o CORS do primeiro pedido de cada URL, por isso o `&origem=`. Mesmo assim, o volume (até 38 mil linhas por ente e mês) obriga a gerar no CI.
- **Confiabilidade:** alta na origem (dado declarado pelo próprio ente e validado pelo Tesouro), mas há entes que não entregam ou entregam com atraso, e a classificação de PO varia entre entes. Exige validação cruzada com o RREO (soma dos Poderes ≈ total do ente).

### 3.2 Siconfi: RREO e RGF (já em uso; ampliar anexos)

- **RREO Anexo 02** (despesa por função/subfunção, dotação x empenhado x liquidado) e **Anexo 01** já consultado. Bimestral, por ente, sem quebra por Poder.
- **RGF Anexo 01** já em uso. Quadrimestral, por Poder e órgão, só pessoal.
- Uso proposto: o RREO continua como **total de controle** para validar as somas por Poder vindas da MSC.

### 3.3 SIOP (Secretaria de Orçamento Federal): orçamento da União

- **Cobertura:** todo o orçamento fiscal e da seguridade da União, incluindo os três Poderes, MPU e DPU. Órgãos de interesse: 01000 Câmara, 02000 Senado, 03000 TCU, 10000 STF, 11000 STJ, 12000 Justiça Federal, 13000 Justiça Militar (STM), 14000 Justiça Eleitoral (TSE e TREs), 15000 Justiça do Trabalho (TST e TRTs), 16000 Justiça do DF, 17000 CNJ, 20000 Presidência da República, 34000 MPU. As unidades orçamentárias (UO) separam o tribunal superior dos regionais (ex.: 14101 TSE, 15101 TST, 17101 CNJ). Códigos conferidos no SIOP na Fase 0 (seção 11.1).
- **Granularidade:** PLOA, LOA (dotação inicial), LOA + créditos (dotação atualizada), empenhado, liquidado e pago, por órgão, UO, função, subfunção, programa, ação, GND, fonte, resultado primário.
- **Atualização:** diária para execução (espelha o SIAFI); anual para PLOA/LOA.
- **Formato/API:** endpoint SPARQL público `https://www1.siop.planejamento.gov.br/sparql/` (usado pelo pacote R `orcamentoBR` do CRAN), sem chave. Também há dados abertos em `orcamento.dados.gov.br` com dicionário de dados.
- **Licença:** dados abertos do governo federal.
- **Limites:** não documentados; consultas SPARQL agregadas são leves, as detalhadas são pesadas. Usar só no CI.
- **CORS:** não (Fase 0: o Virtuoso não manda `Access-Control-Allow-Origin`). Gerar no CI.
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
- **CORS:** não (Fase 0: a API do CKAN não manda `Access-Control-Allow-Origin`). Uso previsto só no CI.

### 3.6 Câmara e Senado (dados abertos)

- **Já em uso:** CEAP (Câmara, ao vivo) e CEAPS (Senado, gerado).
- **Verba de gabinete e remuneração:** a Câmara publica a verba de gabinete por deputado na página de transparência, e o Senado publica remuneração de servidores e gastos de gabinete no portal de transparência dele. Não há endpoint documentado na API v2 da Câmara para verba de gabinete; a Fase 0 confirma se existe arquivo aberto. Se não existir, fica fora (regra: sem fonte implementada, não aparece).
- **Orçamento da casa:** vem do SIOP (órgãos 01000 e 02000), não das APIs das casas.

### 3.7 Judiciário (CNJ e tribunais)

- **Justiça em Números (CNJ):** relatório anual com base de dados aberta e painel. Traz despesa total, despesa com pessoal, custo por habitante, força de trabalho e produtividade por tribunal. Anual, com um ano de defasagem. Formato e licença conferidos na Fase 0 (seção 11.4): CSV separado por ponto e vírgula, em ZIP, por ramo de Justiça, tribunal e ano desde 2009, sob a Portaria CNJ 216/2012. Excelente para contexto ("custo por habitante"), não para execução mensal.
- **Anexo II da Resolução CNJ 102/2009:** cada órgão publica mensalmente dotação, empenhado, liquidado e pago por UO, ação e GND (o CNJ publica o seu em PDF, com origem no Tesouro Gerencial). Fonte oficial, mas em PDF e espalhada por ~90 tribunais: não vale extrair. Para tribunais federais, o SIOP traz o mesmo dado estruturado; para TJs, a MSC (PO do Judiciário estadual).
- **CORS:** não se aplica (geração no CI).

### 3.8 Tribunais de Contas estaduais e municipais

- Alguns TCEs têm portais com dados de todos os municípios do estado (ex.: TCE-SP, Portal da Transparência Municipal; TCE-RS; TCE-PE, Tome Conta). Cada um tem formato, cobertura e termos próprios.
- **Recomendação:** não integrar agora. O Siconfi já cobre os mesmos municípios com padrão nacional. TCE fica como fonte de conferência pontual e possível fase futura para municípios que não entregam ao Siconfi.

### 3.9 Quadro-resumo

| Fonte | Esferas | Por Poder/órgão | Dotação x execução | Periodicidade | Chave | Navegador | Recomendação |
|---|---|---|---|---|---|---|---|
| Siconfi MSC orçamentária | U, E, M | Sim (PO) | Sim | Mensal | Não | Sim, mas volume exige CI | **Principal para E e M** |
| Siconfi RREO/RGF | U, E, M | RGF sim (pessoal) | RREO sim (ente) | Bi/quadrimestral | Não | Sim | Total de controle; manter |
| SIOP SPARQL | U | Sim (órgão, UO) | Sim | Diária | Não | Não (CI) | **Principal para União** |
| Portal da Transparência (API) | U | Sim | Execução | Diária | **Sim** | Não | Só CI, conferência |
| Portal da Transparência (download) | U | Sim | Execução | Mensal | Não | Não (arquivo) | CI, complemento |
| Tesouro Transparente | U, E, M | Depende | Depende | Mensal/anual | Não | Não | Carga histórica |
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

## 11. Resultados da Fase 0 (20/12/2026)

Testes feitos com scripts descartáveis rodando num navegador comum (a rede da sessão de desenvolvimento não alcança os hosts `gov.br`). Os scripts não entram no repositório. Nenhum arquivo foi baixado além das respostas das consultas.

### 11.1 SIOP (SPARQL): confirmado

- **Endpoint:** `GET https://www1.siop.planejamento.gov.br/sparql/?query=<SPARQL>&format=application/sparql-results+json`, sem chave, Virtuoso 06.01.3127. Um grafo por exercício: `http://orcamento.dados.gov.br/2000/` até `.../2026/`.
- **Vocabulário (`loa:` = `http://vocab.e.gov.br/2013/09/loa#`):** cada `loa:ItemDespesa` tem `loa:temUnidadeOrcamentaria` (a UO tem `loa:temOrgao`, `loa:codigo` e `rdfs:label`), `loa:temGND`, `loa:temFuncao`, `loa:temAcao` etc., e os valores `loa:valorProjetoLei` (PLOA), `loa:valorDotacaoInicial` (LOA), `loa:valorLeiMaisCredito` (dotação atualizada), `loa:valorEmpenhado`, `loa:valorLiquidado`, `loa:valorPago` (`xsd:decimal`, reais).
- **Data da extração:** `<.../id/2026/Exercicio/2026> loa:dataUltimaAtualizacao "2026-12-19T01:53:43.766-03:00"`. É a competência a mostrar ("acumulado até 19/12/2026").
- **Consulta usada** (agregada por órgão e UO; 25 s no servidor; trocar `GROUP BY` para só `?orgao` cai para 13 s):

```sparql
PREFIX loa: <http://vocab.e.gov.br/2013/09/loa#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?orgao ?nomeOrgao ?uo ?nomeUo
  (SUM(?ini) AS ?dotacaoInicial) (SUM(?atu) AS ?dotacaoAtualizada)
  (SUM(?emp) AS ?empenhado) (SUM(?liq) AS ?liquidado) (SUM(?pag) AS ?pago)
WHERE { GRAPH <http://orcamento.dados.gov.br/2026/> {
  ?i a loa:ItemDespesa ;
     loa:temUnidadeOrcamentaria ?u ;
     loa:valorDotacaoInicial ?ini ; loa:valorLeiMaisCredito ?atu ;
     loa:valorEmpenhado ?emp ; loa:valorLiquidado ?liq ; loa:valorPago ?pag .
  ?u loa:temOrgao ?o ; loa:codigo ?uo ; rdfs:label ?nomeUo .
  ?o loa:codigo ?orgao ; rdfs:label ?nomeOrgao .
  FILTER (?orgao IN ("01000","02000","03000","10000","11000","13000","14000","15000","17000","20000"))
} } GROUP BY ?orgao ?nomeOrgao ?uo ?nomeUo ORDER BY ?orgao ?uo
```

- **Resultado (2026, acumulado até 19/12/2026, R$ milhões, por órgão):**

| Órgão | UOs | Dotação inicial | Dotação atualizada | Empenhado | Liquidado | Pago |
|---|---|---|---|---|---|---|
| 01000 Câmara dos Deputados | 2 (01101 Câmara, 01901 Fundo Rotativo) | 9.262 | 9.275 | 8.680 | 7.901 | 7.251 |
| 02000 Senado Federal | 1 (02101) | 6.817 | 6.817 | 6.487 | 6.131 | 5.741 |
| 03000 Tribunal de Contas da União | 1 (03101) | 3.311 | 3.311 | 3.186 | 3.042 | 2.793 |
| 10000 Supremo Tribunal Federal | 1 (10101) | 1.099 | 1.130 | 1.079 | 1.004 | 1.004 |
| 11000 Superior Tribunal de Justiça | 1 (11101) | 2.488 | 2.478 | 2.397 | 2.226 | 2.057 |
| 13000 Justiça Militar da União | 1 (13101) | 935 | 936 | 911 | 881 | 866 |
| 14000 Justiça Eleitoral | 29 (14101 TSE, 14102 a 14128 TREs, 14901 Fundo Partidário) | 14.001 | 13.825 | 13.259 | 12.441 | 12.007 |
| 15000 Justiça do Trabalho | 26 (15101 TST, 15102 a 15125 TRTs, 15126 CSJT) | 32.341 | 32.497 | 31.522 | 30.589 | 27.833 |
| 17000 Conselho Nacional de Justiça | 1 (17101) | 609 | 598 | 511 | 429 | 422 |
| 20000 Presidência da República | 4 (20101 Presidência, 20118 ABIN, 20415 EBC, 20927 Fundo de Imprensa Nacional) | 3.853 | 3.964 | 3.388 | 2.855 | 2.745 |

- **Consequências para a Fase 1:**
  - Nos órgãos que reúnem vários tribunais, o cartão do tribunal superior usa a **UO** dele (14101 TSE: atualizada 2.927, pago 2.214; 15101 TST: atualizada 1.975, pago 1.670), e o total do ramo aparece como contexto, sem somar com o tribunal.
  - A Presidência tem UOs de outras naturezas (ABIN, EBC): o cartão mostra a UO 20101 e lista as demais à parte.
  - Há UO com dotação e execução zero (15126 CSJT: dotação inicial 2.589, atualizada 490, empenhado 0). Execução zero é dado da fonte, não erro; o validador não pode tratá-la como falha.
  - O nome do órgão vem sem acento em alguns casos ("Camara dos Deputados"): usar o nome da UO ou um mapa revisado à mão.
  - Valores em `xsd:decimal`; o `SUM` às vezes volta sem as casas decimais. Arredondar para reais no script.

### 11.2 Siconfi, MSC orçamentária: confirmado

- **Endpoint:** `GET https://apidatalake.tesouro.gov.br/ords/siconfi/tt/msc_orcamentaria?id_ente=<IBGE>&an_referencia=<ano>&me_referencia=<mês>&co_tipo_matriz=MSCC&classe_conta=<5|6>&id_tv=ending_balance&offset=<n>`. Campos por linha: `conta_contabil`, `poder_orgao`, `funcao`, `subfuncao`, `natureza_despesa`, `fonte_recursos`, `ano_fonte_recursos`, `valor`, `natureza_conta` (`D`/`C`), `data_referencia`. Páginas de 5.000 linhas com `hasMore`.
- **Volume (out/2026):** São Paulo (35) 17.452 linhas na classe 5 e 26.556 na classe 6 (6 páginas, 10 s); Minas Gerais (31) 11.891 e 37.818; município de São Paulo (3550308) 7.924 e 10.326.
- **Contas (saldo final, `ending_balance`):**
  - Dotação inicial: `5221101xx` (classe 5, natureza devedora). Não é `522110000`, que não aparece.
  - Créditos adicionais: `52212xxxx`; cancelamentos: `52219xxxx`.
  - Dotação atualizada: soma da classe 6 em `62211` (disponível) + `62212` (indisponível/contingenciado) + `62213` (utilizado), natureza credora.
  - Empenhado: `6221301` (a liquidar) + `6221302` (em liquidação) + `6221303` (liquidado a pagar) + `6221304` (pago).
  - Liquidado: `6221303` + `6221304`. Pago: `6221304`.
  - Sinal: valor com `natureza_conta` igual à natureza normal da conta soma; a oposta subtrai.
- **`poder_orgao` encontrado:** estados usam `10111` (Executivo) e `10112` (Executivo, RPPS), `20211` (Assembleia), `20212` (TCE), `30390` e `30391` (Judiciário: TJ e Justiça Militar estadual em MG e SP), `50511` (Ministério Público), `60611` (Defensoria). O município de São Paulo usa `10131`/`10132` (Prefeitura e RPPS), `20231` (Câmara Municipal), `20232` (TCM). O primeiro dígito é o Poder (1 E, 2 L, 3 J, 5 MP, 6 DP).
- **Resultado (out/2026, R$ milhões):**

| Ente | Poder/órgão | Dotação inicial | Dotação atualizada | Pago |
|---|---|---|---|---|
| SP (35) | 10111 Executivo | 306.661 | 317.573 | 228.728 |
| SP (35) | 20211 Assembleia | 1.523 | 1.523 | 978 |
| SP (35) | 20212 TCE | 1.340 | 1.343 | 912 |
| SP (35) | 30390 Judiciário | 19.382 | 20.907 | 14.330 |
| SP (35) | 50511 Ministério Público | 4.455 | 4.489 | 3.367 |
| SP (35) | 60611 Defensoria | 1.860 | 1.920 | 1.471 |
| MG (31) | 10111 Executivo | 100.091 | 108.112 | 73.230 |
| MG (31) | 20211 Assembleia | 2.436 | 2.440 | 1.734 |
| MG (31) | 30390 Judiciário | 16.224 | 16.384 | 10.481 |
| MG (31) | 50511 Ministério Público | 4.791 | 4.846 | 3.571 |
| São Paulo (3550308) | 10131 Prefeitura | 119.654 | 126.080 | 85.880 |
| São Paulo (3550308) | 20231 Câmara Municipal | 1.339 | 1.337 | 836 |
| São Paulo (3550308) | 20232 TCM | 639 | 632 | 433 |

- **Consequências para a Fase 2:** os códigos de `poder_orgao` variam por esfera (estados com `1011x`, `2021x`, `3039x`; municípios com `1013x`, `2023x`); o mapa PO → rótulo fica em arquivo revisado à mão, e um PO desconhecido entra como "outro órgão do Poder X" com o código ao lado, sem sumir. A conferência com o RREO continua necessária (a soma inclui RPPS e intraorçamentárias).

### 11.3 CORS (pedido `fetch` a partir de outra origem, `https://example.com`)

| Host | Alcançável | `Access-Control-Allow-Origin` | Conclusão |
|---|---|---|---|
| `apidatalake.tesouro.gov.br` (MSC) | sim | devolve a origem que pediu | Sim, com o cuidado do `&origem=` (a CDN guarda o CORS do primeiro pedido: uma URL já pedida por outra origem veio sem o cabeçalho) |
| `www1.siop.planejamento.gov.br` (SPARQL) | sim | ausente | Não: só CI |
| `www.tesourotransparente.gov.br` (CKAN) | sim | ausente | Não: só CI |
| `orcamento.dados.gov.br` | sim | ausente | Não: só CI |
| `www.cnj.jus.br` | sim | ausente | Não: só CI |

Resultado prático: a Fase 1 (SIOP) gera JSON estático no CI e não muda a CSP; a Fase 2 também deve gerar no CI pelo volume, embora a MSC aceite CORS.

### 11.4 CNJ, Justiça em Números: confirmado

- **Arquivo:** a página do Justiça em Números aponta a base 2026 (ano-base 2025) em `https://www.cnj.jus.br/wp-content/uploads/2026/09/17-set-2026.zip` (ZIP, 4,2 MB, atualizado em 17/09/2026). Bases anteriores seguem o mesmo padrão (nome com a data da atualização).
- **Formato:** pela Portaria CNJ 216/2012, CSV separado por ponto e vírgula, um arquivo por ramo de Justiça, com os dados de cada tribunal e ano desde 2009; nomes de campos na primeira linha, com as siglas dos anexos da Resolução CNJ 76/2009. O ZIP não foi aberto nesta fase (fica para a Fase 4).
- **Licença:** não há licença aberta explícita (CC ou similar). A Portaria 216/2012 torna a base de "consulta pública permanente", com fundamento na Lei de Acesso à Informação, e o CNJ não se responsabiliza pelo uso indevido. Tratamento proposto: dado público de reuso livre com citação da fonte e da data do arquivo, como os demais dados do app.
- **CORS:** não (11.3). Só CI.

### 11.5 Pendências que não eram desta fase

- Verba de gabinete da Câmara e do Senado (3.6): não testada; continua fora até haver arquivo aberto.
