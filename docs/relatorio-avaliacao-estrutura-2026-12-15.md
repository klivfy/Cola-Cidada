# Relatório de avaliação estrutural — Monitor Cidadão

**Data:** 15/12/2026 (America/Sao_Paulo) · **Base:** `main` após merge #47–#49 (`b7d0fd8`)  
**Escopo:** PWA web canônica + Expo irmão · uso diário do cidadão (consulta pública + acompanhamento local)  
**Método:** inventário de rotas/módulos/dados/testes/deploy + critique Impeccable pós-#47 + cruzamento com `PRODUCT.md`, `DESIGN.md` e `plano-evolucao-aplicacao.md`  
**Premissa:** sem inventar métricas de adoção; cada item cita por que importa no uso diário.

---

## 1. Diagnóstico da estrutura atual

### 1.1 Arquitetura em uma frase

PWA vanilla (ESM + CSS) com hash-router, sem login, lista de acompanhamento só no `localStorage`, consultas a APIs oficiais no navegador e snapshots fiscais gerados; deploy Cloudflare Workers Static Assets em `monitor-cidadao.com.br`; Expo SDK 57 espelha parte do núcleo mas atrasa em Resumo, backup, domicílio, share e dossiê.

### 1.2 Superfícies

| Camada | Situação |
| --- | --- |
| Rotas nav | Painel · Resumo · Comparador · Alertas · Perfil (+ Quem acompanho / Poderes ocultos) |
| Default | `#/painel` — alinhado a “consulta pública primeiro” |
| Dados vivos | Câmara, Senado, Siconfi, PNCP (timeout/retry/cache 5 min) |
| Dados estáticos | Executivo, STF, assembleias, polos, CEAPS, emendas, poderes, CNPJs |
| Persistência | `monitor-cidadao:v1` · backup JSON · tema · domicílio · prefs/alertas |
| Qualidade web | Unit + Playwright (a11y, integrity, offline, share) + CI |
| Expo | Tabs Painel/Acompanho/Comparador/Alertas/Perfil · sync de JSON · notificações locais (não provadas em device) |

### 1.3 Pontos fortes (manter)

1. Público antes do pessoal: Painel sem cadastro; acompanhar opcional e local.  
2. Honestidade de fonte na maior parte das fichas (órgão, consulta, amostras parciais).  
3. Higiene Operate: alvos ≥44px, skip link, foco em H1, reduced motion, tema sistema/claro/escuro.  
4. CI e testes de integridade que barram gastos inventados e backup inválido.  
5. Resumo acompanhado já enxuto (coluna narrativa pós-#49); filtros por poder no Painel (pós-#48).

### 1.4 Tensões estruturais

| Tensão | Efeito no uso diário |
| --- | --- |
| Chrome Stitch (side + header + LGPD + footer) vs balcão | Viewport móvel gasto em “app de conta” |
| Comparador com 4 jobs | Cidadão não sabe se veio ver voto ou confrontar |
| Painel “Todos” = 9 cargos | Sobrecarga antes da primeira busca |
| Web à frente do Expo | Portabilidade LGPD e rotina nativa incompletas |
| Heurísticas (tema/jabuti) com linguagem forte | Risco de ler estimativa como fato oficial |
| Cache memória + SW | “Atualizar” pode não sentir atualização |

### 1.5 Score de referência

Critique shell pós-#47: **26/40** (heurísticas Nielsen, Operate). P1 restantes: default do Painel, Comparador multi-produto, chrome/vocabulário.

---

## 2. Inventário ampliado (correções · melhorias · funções)

Legenda: **Tam.** P/M/G · **Pri.** P0 (integridade/confiança) · P1 (rotina diária) · P2 (amadurecimento).

### 2.1 Correções e riscos de integridade

| # | Item | Por que no uso diário | Tam. | Pri. |
| --- | --- | --- | --- | --- |
| C01 | UF inventada no dossiê (`p.uf \|\| 'SP'`) | Relatório impresso pode mentir o estado | P | P0 |
| C02 | Telefone de gabinete inventado (`3215-5000`) | Número padrão vira “oficial” na ficha | P | P0 |
| C03 | Hash SHA-256 do dossiê não cobre o HTML exibido | Selo sugere conferência que não existe | M | P0 |
| C04 | Copy “AUDITORIA CÍVICA / Dossiê Oficial” | Soa atestado do órgão | P | P0 |
| C05 | Análise temática com “risco ALTO” tipo jabuti | Heurística local lida como veredito jurídico | M | P0 |
| C06 | Badge “Mandato Monitorado” | Vocabulário de vigilância vs acompanhar | P | P1 |
| C07 | Card share: “PRIVACIDADE TOTAL” | Overclaim LGPD | P | P1 |
| C08 | Filtro temático substring `ia` | Falsos positivos em “tecnologia” | P | P1 |
| C09 | Consolidação Senado por matter/summary | Turnos distintos podem colapsar | M | P1 |
| C10 | IDs de alerta CEAP com `docNumber` vazio | Dedupe quebra leitura | P | P1 |
| C11 | Soma CEAP no dossiê sem disclaimer de amostra | Parece total do mandato | P | P0 |
| C12 | Share do confronto centrado só no deputado A | PNG enviesa a comparação | P | P1 |
| C13 | Share de perfil sem fato verificável + link | Export ornamental | P | P1 |
| C14 | Dossiê Senado sem bloco CEAPS espelhado | Relatório incompleto vs ficha | M | P1 |
| C15 | Expo alertas sem lido/não lido | Paridade quebrada com web | M | P1 |
| C16 | Backup web↔Expo incompleto | Quebra portabilidade / Art. 18 | G | P0 |
| C17 | Domicílio default SP sem confirmação | Contas/Painel partem de SP | P | P1 |
| C18 | Município texto livre ≠ IBGE | Emendas/região desalinhadas | M | P1 |
| C19 | Notificação PWA só do 1º alerta | Parece falha de verificação | P | P2 |
| C20 | Feed só com primeiro nome | Homônimos confundem | P | P2 |
| C21 | Purge não limpa SW/Cache API | “Apaguei tudo” mente | M | P1 |
| C22 | Campos mortos `onboardingDone` / `auditCount` | Lixo no backup | P | P2 |
| C23 | Agenda rotulada ampla, só Câmara | Expectativa vs cobertura | P | P2 |
| C24 | % de acordo com amostra incompleta | Confronto parece regra | M | P1 |
| C25 | JSON estáticos sem banner de geração na UI | CEAPS/poderes/emendas “velhos” invisíveis | P | P1 |
| C26 | Evento legado `cola:storage-error` | Nome de marca antiga | P | P2 |
| C27 | Emendas ligadas só por nome normalizado | Homônimos / troca de partido | M | P1 |
| C28 | Roster TSE = eleitos, não titulares atuais (estadual) | Pessoa errada na lista | M | P1 |
| C29 | SW pode servir resposta Congresso após “Atualizar” | Sensação de cache mentiroso | M | P1 |
| C30 | Foto Câmara no share bloqueada por CORS | Card sem rosto vs senador | M | P2 |

### 2.2 Melhorias de UX / IA (uso diário)

| # | Item | Por que no uso diário | Tam. | Pri. |
| --- | --- | --- | --- | --- |
| U01 | Default Painel ≠ Todos (domicílio / 3 atalhos) | Reduz parede de 9 cargos | M | P1 |
| U02 | Separar Comparador (votações / confronto / MPVs) | Um job por entrada | G | P1 |
| U03 | Delta “o que mudou desde a última visita” | Rotina sem reler tudo | G | P1 |
| U04 | Deep links públicos pessoa/votação | Compartilhar sem expor lista | G | P1 |
| U05 | Busca global (pessoa / órgão / proposição) | Atalho diário | G | P1 |
| U06 | Regras pessoais de alerta (limiar/pessoa) | R$ 5 mil fixo é cego | M | P1 |
| U07 | Busca no histórico de alertas | Lista até 200 | M | P1 |
| U08 | Check ao reabrir PWA (opt-in) | Não depender só do botão | M | P1 |
| U09 | Preferências de alerta no fluxo pós-Acompanhar | Descoberta | P | P2 |
| U10 | Chips de filtro de alertas na web | Paridade Expo | P | P2 |
| U11 | Resumo incluir gastos/projetos recentes | Casa completa do acompanhamento | M | P1 |
| U12 | Próximo passo para acompanhados não-parlamentares | Executivo/STF/vereador | M | P1 |
| U13 | Poderes na navegação (ou atalho claro) | Contas hoje escondidas | P | P1 |
| U14 | Guia Emendas Pix fora do Comparador | Descoberta | P | P2 |
| U15 | Selo “estimativa” nos chips de tema | Honestidade | P | P1 |
| U16 | Confronto de senadores | Paridade quem acompanha Senado | G | P2 |
| U17 | Compartilhar uma votação da lista | Evidência pontual | M | P1 |
| U18 | Salvar PDF do dossiê (não só print) | Mobile/PWA | M | P1 |
| U19 | Enxugar chrome (uma marca; LGPD no Perfil) | Viewport móvel | M | P2 |
| U20 | Agrupar “Quem acompanho” | 10+ nomes | M | P2 |
| U21 | Restaurar foco na lista após fechar ficha | Listas longas | P | P2 |
| U22 | Consultas/filtros salvos | Retomar UF/seção/tema | M | P1 |
| U23 | Toast pós-acompanhar mais curto / painel | Caminho cognitivo | P | P2 |
| U24 | Indicador online/offline/cache | Confiança no dado | M | P1 |
| U25 | Glossário acessível de qualquer tela | Termos civis | P | P2 |
| U26 | Ficha: progressive disclosure das abas | Primeiro open | M | P2 |
| U27 | Agenda opt-in ou rota própria | Menos ruído no Resumo | P | P2 |
| U28 | Favoritar votação/projeto/contrato | Retomar consulta | M | P1 |
| U29 | Perfil LGPD curto + ações | Controle do cidadão | P | P2 |
| U30 | Instalar PWA visível no mobile | Sidebar some | P | P2 |
| U31 | Ordenar Resumo por “última atividade” | Quem mexeu ontem | M | P1 |
| U32 | Atalho “minha UF” persistente no Painel | Rotina regional | P | P1 |
| U33 | Empty states com uma ação primária só | Menos escolha | P | P2 |
| U34 | Comparador: última casa usada lembrada | Continuidade | P | P2 |
| U35 | Alertas: agrupar por dia/pessoa | Escaneabilidade | M | P2 |
| U36 | Skeleton com texto de fonte (“Câmara…”) | Expectativa | P | P2 |
| U37 | Erro parcial com escopo explícito | “Só Senado falhou” | P | P1 |
| U38 | Botão Atualizar por seção (não global cego) | Controle fino | M | P2 |
| U39 | Prefetch sob demanda (não idle de tudo) | Dados móveis | P | P2 |
| U40 | Tipografia/contraste chips dark | AA no dia a dia | P | P2 |

### 2.3 Novas funções (cabem nos princípios)

| # | Item | Por que no uso diário | Tam. | Pri. |
| --- | --- | --- | --- | --- |
| N01 | Página Minha região | Representantes + contas do município/UF | G | P1 |
| N02 | Listas temáticas locais | Organizar acompanhados | M | P2 |
| N03 | Anotações privadas por registro | Dúvidas sem sair do aparelho | M | P2 |
| N04 | Acompanhar proposição por ID | Sem seguir o autor | G | P1 |
| N05 | Assinatura de tema (com “por que bateu”) | Rotina temática honesta | G | P2 |
| N06 | Calendário Câmara+Senado | Além dos 5 eventos | G | P2 |
| N07 | Export ICS de evento | Agenda pessoal | M | P2 |
| N08 | Comparação 3–5 parlamentares | Bancada local | G | P2 |
| N09 | Histórico de gastos mês/categoria | Além da amostra curta | G | P2 |
| N10 | Explorador de contratos paginado | Além dos 5 do Painel | G | P2 |
| N11 | Export CSV/JSON da consulta aberta | Trabalho cívico offline | M | P2 |
| N12 | Pacote offline por região/lista | Viagem / conexão ruim | G | P2 |
| N13 | Backup criptografado por senha | Troca de aparelho | G | P2 |
| N14 | Relato de erro com evidências | Correção comunitária | M | P2 |
| N15 | Rascunho LAI a partir de lacuna | Pedido formal | M | P2 |
| N16 | Séries históricas receita/despesa | Contexto temporal | G | P2 |
| N17 | Comparador de municípios semelhantes | Benchmark honesto | G | P2 |
| N18 | Favoritos cross-device via backup | Portabilidade | M | P2 |
| N19 | Widget/atalho “verificar agora” | Hábito | P | P2 |
| N20 | Modo leitura de votação (uma por tela) | Foco mobile | M | P2 |
| N21 | Linha do tempo unificada pessoa | Voto+gasto+PL numa ficha | G | P1 |
| N22 | Aviso de mudança de partido/situação | Refresh útil | M | P1 |
| N23 | Checklist “primeira consulta” opcional | Onboarding sem muro | M | P2 |
| N24 | Mapa simples UF→órgãos (sem GPS) | Orientação espacial | G | P2 |
| N25 | Índice de fontes por tela | Honestidade operacional | M | P1 |
| N26 | Diff de backup (o que muda ao restaurar) | Confiança | M | P2 |
| N27 | Lembrete local de sessão plenária | Só se opt-in | M | P2 |
| N28 | “Copiar citação” com fonte+data | Evidência em chat | P | P1 |
| N29 | Modo convidado vs modo acompanhamento (nav) | Resumo some até 1º follow | M | P1 |
| N30 | Catálogo de limitações por cargo | Evita expectativa falsa | M | P1 |

### 2.4 Expo / paridade móvel

| # | Item | Por que no uso diário | Tam. | Pri. |
| --- | --- | --- | --- | --- |
| E01 | Editar domicílio no Expo | Sem UI, tudo fica SP | M | P0 |
| E02 | Backup export/import no Expo | Controle LGPD nativo | G | P0 |
| E03 | Tema no Perfil Expo | Paridade web | M | P1 |
| E04 | Lido/não lido + marcar todos | Badge honesto | M | P1 |
| E05 | Tela Resumo / feed nativo | Casa pós-acompanhar | G | P1 |
| E06 | Dossiê/PDF nativo | Evidência offline | G | P2 |
| E07 | Cards de compartilhamento nativos | Web Share natural | G | P1 |
| E08 | Estimativa de temas ou omissão explícita | Não prometer feature web-only | M | P2 |
| E09 | Deep links simétricos web↔Expo | Abrir a mesma ficha | G | P1 |
| E10 | `safeUrl` no hydrate Expo | Backup seguro | M | P1 |
| E11 | Glossário no Expo | Paridade educacional | P | P2 |
| E12 | Confronto + share no Comparador Expo | Feature parity | M | P2 |
| E13 | Refresh de fichas no launch Expo | Partido/mandato atual | M | P1 |
| E14 | Prova de background notifications em device | README admite lacuna | G | P2 |
| E15 | `android.package` / `ios.bundleIdentifier` | Distribuição lojas | P | P1 |
| E16 | Testes E2E Expo (smoke) | Regressão nativa | G | P2 |

### 2.5 Ops, performance, a11y, manutenção

| # | Item | Por que no uso diário | Tam. | Pri. |
| --- | --- | --- | --- | --- |
| O01 | Abortar fetch ao trocar de rota | Menos trabalho fantasma | M | P1 |
| O02 | Timeout/Retry-After uniforme | Menos skeleton eterno | M | P1 |
| O03 | Invalidar cache no Atualizar de verdade | Sensação correta | M | P1 |
| O04 | Banner de competência nos JSON | Confiança temporal | P | P1 |
| O05 | Cadência CI por fonte + atraso | Dado não envelhece calado | G | P1 |
| O06 | Política de tamanho/versão do SW | Install fail / misturas | M | P1 |
| O07 | Purge alinhado a SW (ver C21) | Promessa cumprida | M | P1 |
| O08 | Remover `console.log` do SW | Produção limpa | P | P2 |
| O09 | Extrair regras compartilhadas web/Expo | Menos divergência | G | P2 |
| O10 | Quebrar `politicos.js` | Manutenção | M | P2 |
| O11 | Testes: dossiê hash, PNG, backup, gasto vazio | Trava P0 | M | P0 |
| O12 | Monitor de contrato das APIs | Quebra silenciosa | G | P2 |
| O13 | Matriz a11y VoiceOver/TalkBack/WebKit | Inclusão real | G | P2 |
| O14 | Orçamento LCP/INP Painel mobile | Lista utilizável | M | P2 |
| O15 | Virtualização listas longas | Vereadores/câmaras | M | P2 |
| O16 | Fallback estável de fotos | Share/avatares | M | P2 |
| O17 | Documentar limitações por tela | Expectativa | M | P2 |
| O18 | Smoke pós-deploy canônico | Confirma versão pública | G | P1 |
| O19 | Cutover completo `cola-cidada` → `monitor-cidadao` | Um canônico | M | P1 |
| O20 | `aria-live` em contagens | SR | P | P2 |
| O21 | Alvos 44px em icon-buttons densos | Toque | P | P1 |
| O22 | Foco pós-modais (dossiê/share/análise) | Teclado | P | P2 |
| O23 | Contraste chips azul/ouro no escuro | AA | P | P2 |
| O24 | Reduzir APP_SHELL do SW (on-demand) | Install mais leve | M | P2 |
| O25 | Inventário vivo de recursos (M30) | Não orphan docs | M | P2 |

---

## 3. Totais

| Grupo | Qtde |
| --- | --- |
| Correções / integridade (C) | 30 |
| UX / IA diária (U) | 40 |
| Novas funções (N) | 30 |
| Expo / paridade (E) | 16 |
| Ops / perf / a11y (O) | 25 |
| **Total** | **141** |

Por prioridade (aprox.): **P0 ≈ 12** · **P1 ≈ 70** · **P2 ≈ 59**.

---

## 4. Ondas sugeridas (sem calendário)

### Onda A — confiança (antes de ampliar)

C01–C05, C11, C16, E01–E02, O11 · meta: nada inventado, selos honestos, backup nativo.

### Onda B — rotina diária

U01–U08, U11, U22, U24, N01, N04, N21–N22, N28–N30, O01–O05 · meta: achar, atualizar, retomar, delta.

### Onda C — Comparador e Painel

U02, U15–U17, default Painel, deep links U04/E09 · meta: um job por superfície.

### Onda D — Expo paridade + ops

E03–E07, E13–E15, O06–O07, O18–O19 · meta: mesmo cidadão nos dois clientes.

### Onda E — expansão

Restante N/U P2 · só após A–C estáveis.

---

## 5. O que *não* fazer (anti-lista)

- Servidor próprio de sync de acompanhados (quebra o posicionamento).  
- Ranking de “melhor parlamentar” / nota de qualidade.  
- Proxy de fotos se implicar armazenar identidade política.  
- Push remoto centralizado obrigatório.  
- Ampliar jabuti/IA sem rótulo de estimativa local.

---

## 6. Referências

- `PRODUCT.md`, `DESIGN.md`  
- `.impeccable/critique/2026-12-15T16-24-01Z__src-main-js.md`  
- `docs/plano-evolucao-aplicacao.md` (M01–M30, N01–N30)  
- `docs/plano-de-acao-design.md`  
- Código: `src/main.js`, `src/views/*`, `src/store.js`, `src/dossier.js`, `src/share.js`, `expo-app/`

---

*Relatório gerado para apoiar priorização de produto. Itens C01/C02/C03/C05 foram conferidos no código em 15/12/2026.*
