# Relatório Anti-Vício — melhorias necessárias

Modo: **Operar** | Comando: **/auditar** | Profundidade: **padrão**  
Produto: Monitor Cidadão · PWA web (canônico) · WCAG 2.2 AA · temas claro/escuro  
Base: `main` pós-#50/#51 (onda A de confiança) · 15/12/2026 (America/Sao_Paulo)  
North star: Balcão da Transparência (`DESIGN.md`)

## Veredito

O app já opera como balcão público (Painel primeiro, acompanhamento local), e a onda A removeu os engodos mais graves de dossiê/share/jabuti. O que ainda atrasa o uso diário é **estrutura de tarefa** (Comparador com quatro jobs, chrome que compete com o conteúdo) e **honestidade residual de copy** (auditoria/fiscalização/minimização absoluta), mais alguns **pisos de toque e contraste de token**.

Não reinventar o produto: refinar Operate. Não polir gradiente nem inventar métricas de adoção.

## Notas por dimensão (0–4 · total /24)

| Dimensão | Nota | Problema principal |
| --- | ---: | --- |
| Acessibilidade | 3 | Abas/tabs sem piso 44px; `--outline` e `--secondary-c` inseguros como texto no claro |
| Estrutura visual | 2 | Chrome (side + header + LGPD + footer + mobile nav) compete; Comparador = 4 produtos |
| Tema e tokens | 3 | Sistema M3 coerente; acento secundário `#718bff` falha AA no claro |
| Responsivo e toque | 2 | Tabs e chips densos; viewport móvel gasto em chrome antes do dado |
| Performance | 3 | Shell estável; “Atualizar” vs SW/cache ainda pode mentir a sensação |
| Integridade e honestidade | 3 | P0s de dossiê/telefone/hash fechados; restam SP silencioso, “auditoria”, share de fiscalização |
| **Total** | **16/24** | Faixa **bom** (16–20) |

## Já fechado (não reabrir)

Onda A (#51): UF/telefone inventados, hash do HTML, copy de consulta local, estimativa (não “risco ALTO”), share “dados só neste aparelho”, CEAP como amostra, Painel default no poder da seção, testes de integridade de copy. Ver `tests/unit/integrity-copy.test.mjs`.

## Achados — melhorias necessárias

Legenda de evidência: `[INFERIDO]` código · `[CALCULADO]` contraste · `[VERIFICADO]` produção SW v47 · `[APARELHO]` device real.

| Sev. | Problema | Local | Por que importa | Correção | Evidência |
| --- | --- | --- | --- | --- | --- |
| P0 | Domicílio silencioso vira SP | `painel.js`/`poderes.js` `homeUf`; `perfil.js` select | Contas e listas partem de SP sem o cidadão confirmar — engana a consulta regional | Pedir UF (e município quando couber) na 1ª visita ou usar “não definido” até escolher; nunca auto-aplicar SP em filtro | `[INFERIDO]` `\|\| 'SP'` |
| P0 | Brand/footer ainda vende “auditoria” | `brand.js` `COMPANY_BLURB`; `perfil.js` “minimização absoluta” + “histórico de auditoria” | Soa órgão/certificação; conflita com balcão e com onda A | Reescrever: software cívico / dados abertos; “histórico de consultas neste aparelho” | `[INFERIDO]` |
| P1 | Comparador = 4 produtos numa aba | `comparador.js` `#house-tabs` | Cidadão não sabe se veio ver voto, MPV ou confrontar — carga cognitiva | Separar: Votações (Câmara/Senado) · Confrontar · MPVs (entrada própria ou nested) | `[INFERIDO]` + critique 26/40 |
| P1 | Share card: “CONTROLE SOCIAL E FISCALIZAÇÃO DO MANDATO” | `share.js` ~L38 | Overclaim de vigilância; card público carrega tom policial | Título: “Consulta a dados abertos” / “Mandato em exercício” | `[INFERIDO]` |
| P1 | Modal dossiê ainda se chama “Dossiê Cívico de Prestação de Contas” | `dossier.js` H3 | Cabeçalho do modal contradiz o corpo “consulta local” | “Relatório local” / “Consulta salva neste aparelho” | `[INFERIDO]` |
| P1 | Tabs de seção &lt; 44px de alvo | `styles.css` `.tabs button` | Viola piso de toque Operate no Painel/Comparador/ficha | `min-height: 44px` (+ padding); manter densidade com tipografia, não com alvo | `[INFERIDO]` CSS |
| P1 | `--secondary-c` `#718bff` no claro = 2,92:1 | `styles.css` token | Texto/ícone só nessa cor falha AA | Usar `--on-secondary-container` / primary para texto; `#718bff` só em superfície colorida com `on-*` | `[CALCULADO]` 2,92:1 |
| P1 | `--outline` `#6e7a6c` no claro = 4,29:1 | tokens | Se usado como corpo/muted, falha AA texto | Reservar outline a borda; texto secundário só `--muted` / on-surface-variant (8,87:1 OK) | `[CALCULADO]` 4,29:1 |
| P1 | Chrome compete com o dado | `main.js` `shell()`: side 256px + header 64 + LGPD card + footer + mobile nav ~80 | No celular a 1ª dobra é app-chrome, não mandato | LGPD só no Perfil; footer uma linha; uma marca | `[INFERIDO]` critique P2 elevado a P1 móvel |
| P2 | UF inventada `BR` no card | `politicos.js` `p.uf \|\| 'BR'` | Homônimo/sem UF parece nacional | “UF não informada” ou omitir | `[INFERIDO]` |
| P2 | Ficha modal com muitas abas + skeletons paralelos | `politicos.js` `openPoliticianDetails` | Primeira abertura satura; Operate pede progressive disclosure | 1ª dobra: identidade + 1 fato + CTA; resto sob demanda | `[INFERIDO]` |
| P2 | “Atualizar” vs cache SW | `sw.js` + fluxos refresh | Usuário acha que viu dado novo e não viu | Invalidar cache de API no Atualizar; indicador online/cache | `[INFERIDO]` backlog O03 |
| P2 | Chip não interativo 32px | `DESIGN.md` chip height 32; CSS | Confunde com controle; abaixo do conforto toque | Chips só-leitura sem hit-area; interativos ≥44 | `[INFERIDO]` |
| P2 | Expo sem domicílio/backup paridade | `expo-app` | Portabilidade LGPD quebrada entre web e nativo | UI de domicílio + export/import no Expo | `[INFERIDO]` C16/E01/E02 |
| P3 | Share footer hardcoded `#68736b` | `share.js` | 4,63:1 marginal; fora dos tokens | Usar token muted do tema do card | `[CALCULADO]` 4,63:1 |
| P3 | Vocabulário “monitoramento” residual | badges/titles | Distancia do glossário balcão (acompanhar/consulta) | Passar glossário único | `[INFERIDO]` |

## Padrões sistêmicos (contar uma vez)

1. **Tom de auditoria/fiscalização** ainda espalhado (brand, perfil, share, título do modal) depois que o corpo do dossiê já foi corrigido.
2. **Default geográfico SP** em vários módulos — uma decisão errada, vários sintomas.
3. **Multi-job em uma rota** (Comparador) e **chrome empilhado** — mesma causa: Operate sem um job por superfície.
4. **Tokens de acento usados como texto** — regra de uso de token ausente no handoff.

## O que funciona

1. Painel público sem login; acompanhar opcional e local (`PRODUCT.md`).
2. Onda A: dossiê/share/jabuti honestos o suficiente para não enganar no P0.
3. Skip link, foco em H1, reduced motion, tema sistema/claro/escuro, alvos 44px na maioria dos botões.
4. Empty/erro com retry nas fontes oficiais (Painel, feed, agenda).

## Ordem sugerida de execução (só melhorias)

| Onda | Itens | Efeito no uso diário |
| --- | --- | --- |
| AV-1 confiança residual | P0 SP; brand/perfil auditoria; share + H3 dossiê | Para de mentir geografia e tom oficial |
| AV-2 estrutura Operate | Comparador split; chrome LGPD→Perfil; ficha progressive | Uma tarefa por tela |
| AV-3 piso a11y | Tabs 44px; banir secondary-c/outline como texto; chips | AA tocável no claro |
| AV-4 paridade / cache | Expo backup+domicílio; Atualizar invalida cache | Confiança entre aparelhos e no refresh |

## Anti-lista (não fazer)

- Sync remoto de acompanhados, ranking de parlamentar, “ao vivo” sem fonte, jabuti/IA sem rótulo de estimativa, redesign Persuadir/landing no shell Operate.

## Dependências de aparelho

- Contraste de chips em dark real e alvos com dedo: `[APARELHO]`.
- Home `monitor-cidadao.com.br/` pode responder 403 a bots; assets `/sw.js` e módulos `[VERIFICADO]` com SW v47 em 15/12/2026.
