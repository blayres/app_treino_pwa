# CLAUDE.md — app_treino_pwa (Focus Improve Train)

PWA de treino (Expo 54 + React Native Web) com Supabase (auth + Postgres). Produção na Vercel.

## Comunicação
- Responder **sempre em português do Brasil**. Código, nomes, comentários e mensagens de commit em inglês.
- Explicar o que mudou e o que **não** foi verificado. Nunca afirmar que algo funciona sem ter testado.

## Comandos
| Ação | Comando |
|---|---|
| Dev (web) | `npm run web` → http://localhost:8081 |
| Lint | `npm run lint` (ESLint, config do Expo; zero avisos) |
| Tipos | `npm run typecheck` |
| Testes | `npm test` (Jest + ts-jest, arquivos em `__tests__/`) |
| Cobertura | `npm run test:coverage` |
| Build web | `npm run build:web` |

O pre-commit (Husky) roda `lint`, `typecheck`, `npm test` e `build:web`.

## Git e deploy
- Trabalhar na `develop`. `main` = produção (deploy automático na Vercel a cada push).
- Commit, merge e push **só quando a usuária pedir**. Commits no estilo `feat:/fix:/security:/chore:` em inglês.
- Mudança de banco **antes** do deploy do código que depende dela (ver "Banco").
- `.env` não é versionado (valores na Vercel). Trocar de branch/merge pode apagá-lo da pasta: conferir `ls .env` depois de mexer na `main`; se sumir, recriar a partir de `.env.example` (URL e anon key, públicas) ou do histórico do git.

## Arquitetura
```
App.tsx                  boot de auth, rotas (lazy), redirecionamentos (onboarding / treino em andamento)
src/screens/             telas (lógica de tela + layout); estilos em X.styles.ts
src/components/          componentes reutilizáveis (ver lista abaixo)
src/services/            acesso a dados (Supabase e SQLite local) + lógica pura testável
src/utils/               funções puras genéricas (ex.: decimal.ts)
src/hooks/               hooks reutilizáveis (ex.: useExerciseVideos)
src/store/               zustand: useAppStore (usuário, sessão, onboarding), useDialogStore (alertas)
src/i18n/translations.ts textos em pt (padrão), en, es, fr
src/theme/               cores, espaçamentos, tipografia (tokens)
src/config/features.ts   chaves de funcionalidade (FEATURES)
supabase/*.sql           schema e migrações (aplicadas pela usuária no SQL Editor)
__tests__/               testes Jest (+ fixtures/)
```
- `backendMode` (`src/services/backendMode.ts`): `supabase` em produção, `local` (SQLite) sem env. Toda função de serviço trata os dois modos.
- Lógica de negócio em **funções puras** em `services/` ou `utils/` (testáveis), nunca dentro do JSX.

## Reutilizar SEMPRE — nunca duplicar
Antes de criar algo, procurar (`grep`) se já existe. Se dois lugares precisam da mesma coisa, extrair para um componente/função e usar nos dois.

| Precisa de… | Use |
|---|---|
| Aviso / erro | `showAlert(título, msg)` de `store/useDialogStore` (renderizado pelo `AlertHost`) |
| Confirmação | `ConfirmModal` (`confirmDanger` para ações destrutivas) |
| Banner do topo | `LogoBar` (toda tela; SafeAreaView **sem** `'top'` nos edges) |
| Layout de página | `layout.screen` (SafeAreaView), `layout.content` (+ `layout.contentWithFooter` com FooterButton), `layout.card` / `...cardSurface` |
| "Voltar" + título + subtítulo | `ScreenHeader` |
| Botão principal fixo no rodapé | `FooterButton` (`loading` mostra spinner sem trocar o texto) |
| Cartão de escolha grande | `OptionCard` (`highlight`, `badge`, `disabled` para "Em breve") |
| Sombra | `shadows.card` / `shadows.popover` / `shadows.toast` de `theme/surfaces` (`boxShadow`; nunca `shadow*`/`elevation`) |
| Datas/dias (fuso do aparelho) | `utils/date`: `localDateKey`, `calendarDaysBetween`, `relativeDay` — nunca fuso fixo |
| Editar treino (dias, exercícios, séries) | `ProgramEditor` + `services/programService` (`saveProgram`, `loadProgramDraft`, `draftFromText`) |
| Buscar/criar/apagar exercício | `ExercisePickerSheet` |
| Gráfico de evolução / mini gráfico | `ProgressChart`, `Sparkline` |
| Linha de exercício no treino | `ExerciseRow` (memo; callbacks estáveis via `useCallback`) |
| Cartão com título | `SectionCard` |
| Botão dentro de cartão (primário / contorno) | `ActionButton` |
| Inicial do nome em círculo | `InitialAvatar` |
| Trocar entre o treino do personal e a área do personal | `SwitchViewButton` (`MyTrainingButton` na área do personal; "Alunos" na Home) |
| Botão/elemento à direita do "Voltar" | `ScreenHeader` / `ScreenShell` prop `action` |
| Aluno na lista do personal | `StudentRow` (+ `studentStatus` em `services/coachService`) |
| Animação ou vídeo do personal de um exercício | `ExerciseMedia` (vídeo do personal no lugar do GIF; player `ExerciseVideoPlayer` só monta ao tocar) + `useExerciseVideos(viewerId)` |
| Normalizar texto para busca (acentos/maiúsculas) | `normalizeSearch` de `utils/text` |
| Escolher arquivo do aparelho (web) | `pickFile(accept)` de `utils/pickFile` |
| Dica/tutorial apontando algo na tela | `GuidedTour` + `useTourTarget('id')` no elemento + passo em `services/tours.ts` (`TOURS`); a tela chama `useTourStore().startIfNew(tour)` |
| Carregamento | `Skeleton` só onde entra dado do banco, com o tamanho do elemento real (textos/títulos/rótulos fixos sempre visíveis); só no 1º carregamento — em recarga manter o conteúdo |
| Cache de leitura | `createRequestCache` (`services/requestCache`): TTL, uma requisição por chave, `peek` síncrono para o 1º quadro, `invalidate` após escrita |
| Tela nova code-split | `lazyScreen(import, Fallback)` em `App.tsx` + entrar em `AUTHENTICATED_SCREENS`/`GUEST_SCREENS` (pré-carga) + fallback em `navigation/screenFallbacks` (`ScreenShell`) |
| Números/cargas | `utils/decimal`: `sanitizeDecimalInput`, `parseDecimal`, `formatDecimal`, `formatKg`, `formatKgDelta` |
| Exercício por carga ou por tempo (prancha) | `utils/measure`: `schemeMeasure` (lê do esquema: "3x30s", "4x1min" = tempo), `switchSchemeMeasure`, `targetSeconds`, `formatSeconds`. Por tempo: campo "Tempo (s)" no lugar da carga (salvo em `exercise_loads.load_kg`, fora do histórico de cargas) + cronômetro `HoldTimer` |
| Ícones | SVG inline sobre `StrokeIcon` (traço fino, 24×24): `PencilIcon`, `StudentsIcon`, `DumbbellIcon`; sem libs de ícones |
| Cores/espaços/fontes | tokens de `src/theme` — nunca hex solto em tela nova |
| Textos | `t.chave` de `useI18n()` — nunca string visível hardcoded |
| Nome/dica de exercício, músculo | `utils/exerciseText`: `exerciseName(ex, locale)`, `exerciseTip`, `exerciseNames` (busca em todos os idiomas), `muscleLabel(raw, t.muscles)`. **Nunca** mostrar `exercise.name`/`tip`/`primary_muscle` direto. Catálogo em pt em `name`; traduções em `name_i18n` (`{en,es,fr}`); catálogo sem dicas (ver decisões); exercício novo no catálogo → incluir as traduções do nome (ver `migration_exercise_translations.sql`) |
| Ligar/desligar recurso | `FEATURES` em `src/config/features.ts` |
| Copiar texto (link) | `copyText` de `utils/clipboard` (Clipboard API + fallback; `false` = mostrar o texto para copiar à mão) |
| Guia "instalar na tela inicial" | `openInstallGuide(origem)` de `services/installPrompt` (sheet `InstallGuideHost` no App; ambiente em `utils/installEnvironment`) |

## UI / UX
- **Nunca** `Alert.alert`, `window.alert`, `confirm` — não funcionam no react-native-web. Sempre `showAlert`/`ConfirmModal`.
- Ações destrutivas ou irreversíveis (sair, excluir, substituir treino, apagar registro) **sempre** pedem confirmação.
- **Não trocar o texto de botão durante loading** ("Salvando…"): desabilitar e/ou mostrar `ActivityIndicator`.
- Mobile-first: conferir em ~400px de largura. Botões lado a lado: `flex: 1`, `minHeight: 44`, `justifyContent: 'center'`, texto `textAlign: 'center'` — o texto pode quebrar linha em fr/es sem desalinhar.
- Área de toque ≥ 40px (`minTouchSize` do tema). **`hitSlop` não funciona na web**: para controle pequeno, área invisível de 40px em volta com margem negativa (ver `PillButton`). Todo `Pressable` com `accessibilityRole`; botões só com ícone também com `accessibilityLabel`.
- `accessibilityState` **não** chega ao DOM no react-native-web: usar também `aria-checked` / `aria-selected` / `aria-expanded` / `aria-busy`.
- **4 idiomas**: toda chave nova em pt, en, es e fr (o tipo `Translations` obriga). Conferir textos longos em fr/es.
- Números: mostrar com o separador do idioma (43,5 em pt). Entrada de carga aceita `,` ou `.`.
- Gráficos: seguir a skill `dataviz` (cor validada `colors.chartLine`, grid sólido fino, sem eixo duplo, tooltip + tabela de valores).

## Banco (Supabase)
- Nunca alterar produção diretamente. Toda mudança vira `supabase/migration_<nome>.sql`, **idempotente** (`if not exists`, `drop … if exists`, `create or replace`), aplicada pela usuária no SQL Editor. Documentar no topo do arquivo o que faz e a ordem.
- Atualizar `schema.sql`/migrações para o repositório refletir o banco real (produção já teve triggers/policies fora do repo).
- Código novo que depende de coluna nova deve degradar bem se a migração ainda não rodou quando for barato (ex.: fallback em `getWorkoutExercises`), mas o padrão é: **migração primeiro, deploy depois**.
- Sem transações via PostgREST: operações em várias etapas desfazem o que fizeram em caso de erro (ex.: `createWorkoutForUser`) ou viram RPC `security definer`.

## Segurança
- **RLS em todas as tabelas**: cada usuário só lê/escreve as próprias linhas; admin (`profiles.role = 'admin'`) via `current_profile_is_admin()`; personal só nos alunos vinculados via `is_coach_of(user_id)` (lê tudo, escreve só treino/exercícios do aluno). Ver `supabase/migration_security.sql` e `migration_coach.sql`. Nunca criar policy `using (true)` para escrita.
- Admin é decidido **só** por `profiles.role` no banco. **Nunca confiar em `user_metadata`** (o usuário edita).
- Usuário não pode alterar `profiles.role`/`auth_id` (grants por coluna). Novas colunas editáveis → `grant update (coluna)`.
- RPC `security definer`: `set search_path`, checar `auth.uid()`/dono no início, `revoke … from public, anon` e `grant execute … to authenticated`.
- Privilégios: `anon` só lê `exercise_library`; `authenticated` só SELECT/INSERT/UPDATE/DELETE (sem TRUNCATE). Tabelas/funções novas não recebem nada por padrão (`migration_security_hardening.sql`) → toda função nova precisa de `grant execute … to authenticated` e toda tabela nova de `grant select, insert, update, delete … to authenticated` + RLS + policies.
- No app só existem `EXPO_PUBLIC_SUPABASE_URL` e a anon key. Service role apenas em `scripts/` (env local). **Nunca** commitar segredos; chaves de API (ex.: IA) ficam em Edge Function/secret do Supabase, configuradas pela usuária.
- Validar entrada no cliente (ex.: `sanitizeDecimalInput`, `maxLength`) **e** confiar no banco para autorização.
- Não logar dados pessoais/tokens no console.
- Cabeçalhos de segurança em `vercel.json` (nosniff, frame DENY, HSTS, Permissions-Policy, CSP). **Todo domínio externo novo** (API, imagens, fontes) precisa entrar na CSP (`connect-src`/`img-src`/…), senão é bloqueado. CSP está em `Report-Only` até confirmar zero violações em produção.
- Dependências: `npm audit --omit=dev` sem críticas; `npm audit fix` (nunca `--force` sem testar build/testes).
- Ferramentas de teste/lint/tipos em `devDependencies` (instalar com `-D --save-exact <pkg>@<versão>` para não subir versão maior sem querer). Restam alertas "high" em `image-size`/`postcss`: são do build do Expo (não vão para o navegador) e só saem com `--force` (quebra o Expo 54).
- Auditoria do banco: `supabase/audit_security.sql` (somente leitura) lista RLS, policies, grants, funções e admins.

## Performance
- Telas não críticas com `lazyScreen` (code splitting), **pré-carregadas** logo após o 1º quadro (`preloadWhenIdle`); depois de carregadas renderizam sem suspender. Se abertas antes, mostram o fallback fixo da tela — **nunca página em branco**. Home e Login carregam direto.
- Abertura: com o perfil lembrado (`profileCache`), perfil, treino em andamento e dados da Home (`prefetchHomeData`) saem em paralelo; o logo espera os dados da Home no máximo `HOME_DATA_WAIT_MS`.
- 1º quadro com dados: telas inicializam o estado com `peek`/`getCached*` (useState com função) e atualizam em segundo plano; a Home aquece exercícios e cargas dos treinos em idle (`prefetchWhenIdle`). Tocar num treino navega na hora (não esperar a rede).
- Caches em memória nos serviços (`getWorkoutsByUser`, `getWorkoutExercises`, catálogo do picker): **invalidar após escrita** (`invalidate*Cache`).
- Mostrar cache imediatamente e atualizar em segundo plano; sem "flash" de skeleton em recarga.
- Evitar N+1: buscar em lote / com join do PostgREST. Evitar refetch em cada foco quando o cache basta.
- Escritas por digitação com **debounce** (ex.: cargas: 700 ms; histórico só no blur).
- `useMemo`/`useCallback` em cálculos derivados pesados e listas; `FlatList` para listas longas.
- Sem bibliotecas pesadas para coisas simples (gráficos e ícones são SVG inline). **Nunca** `import 'lib'` só por efeito colateral sem necessidade (ex.: `react-native-gesture-handler` puxava ~1 MB com reanimated).
- Código só do modo local (sql.js / `src/db`) é carregado com `await import('../db')`, nunca import estático — fica fora do bundle principal.
- Buscas independentes em paralelo (`Promise.all`), nunca em sequência.
- Imagens no tamanho em que aparecem (×2 para retina). Ícones web em `assets/icons/` (192/180/512); o `favicon.png` grande fica só para ícone nativo.
- Cache: arquivos com hash no nome (`/_expo/static`, `/assets`) imutáveis; arquivos sem hash (`favicon.png`, `manifest.json`) com cache curto.
- Medir antes/depois: `npx expo export --platform web --source-maps` + somar `sourcesContent` por pacote no `.map` do `index-*.js`. Referência atual: bundle principal ~1,15 MB (~307 KB gzip).

## Testes
- Toda lógica nova em função pura com teste em `__tests__/` (padrão: `progressUtils`, `workoutTextParser`, `programService`, `decimal`).
- Serviços com Supabase: usar o simulador `__tests__/helpers/supabaseMock.ts` (registra tabela/ação/payload/filtros e devolve respostas enfileiradas com `supabaseMock.queue('tabela.acao', …)`); outros serviços com `jest.mock` (ver `programService.test.ts`). Nunca testar contra o banco real.
- Testar o comportamento que importa ao usuário e à segurança: o que é gravado, com quais filtros (ex.: só linhas do usuário), o que acontece em erro (rollback, nada parcial).
- Ao criar um teste, garantir que ele falha se o código quebrar (injetar o bug e ver o teste ficar vermelho).
- **Componentes**: `__tests__/components/*.test.tsx` (projeto Jest `components`, jsdom + react-native-web, `@testing-library/react`). Consultar como o usuário vê: `getByText`, `getByRole('checkbox', { name })`, `getByLabelText` (accessibilityLabel). Componentes que acessam dados: substituir o filho que busca dados por um stub com `jest.mock` (ver `ProgramEditor.test.tsx`). Textos em pt (setup).
- **Telas**: `__tests__/components/screens/*.test.tsx`. Navegação com `jest.mock('@react-navigation/native', () => require('../helpers/navigationMock'))` (`navigation`, `setRoute`, `resetNavigation`); usuário via `useAppStore.setState`; mockar todos os `src/services/*` que a tela importa. `react-native-safe-area-context` já é simulado (`__mocks__/safeAreaContext.js`). No jsdom o `Modal` não termina de fechar: testar que nada foi gravado, não que o modal sumiu.
- Bug corrigido = teste que reproduz o bug. Casos reais vão para `__tests__/fixtures/`.
- Verificar visualmente no navegador (Claude in Chrome) o que muda na UI, em ~400px; usar a conta de teste, **nunca** digitar/salvar dados numa conta real sem permissão.

## Decisões e pendências conhecidas
- Importar treino (`FEATURES.importWorkout`) desligado até ter IA; planejado também "criar treino com IA por perguntas". Saída da IA deve usar `DraftDay`/`saveProgram`.
- Exercícios privados: `exercises.owner_id` (null = catálogo). Séries/descanso/notas por treino em `workout_exercises`.
- Tradução de dados (`migration_exercise_translations.sql`): só o catálogo global é traduzido. O que o usuário/personal escreve (exercícios próprios, títulos de treino, notas) aparece como foi digitado. Os títulos do treino pronto são salvos no idioma de quem o aplica (`defaultProgramTitles`).
- Sem dicas no catálogo (`exercises.tip` = null, decisão da dona do app): dica genérica de técnica nem sempre bate com o que cada personal ensina. O único texto embaixo do exercício é a nota do personal (`workout_exercises.notes`). Não reintroduzir dicas no catálogo sem pedido.
- Treinos sem dia fixo (`migration_workout_schedule.sql`, `utils/schedule`): `workouts.schedule` = `'week'` (dia da semana) ou `'sequence'` (Treino 1, 2, 3… feitos em ordem em qualquer dia). `day_of_week` continua sendo o slot (dia 1–7 ou posição 1–7), então o índice único e `move_workouts()` valem para os dois. O modo fica em cada workout (não no profile) para o personal poder trocar. Rótulos sempre via `slotLabel(t, schedule, slot)`, nunca `t.dayLabels[...]` direto; na Home, o "Próximo" é o seguinte ao último feito (`nextInSequence`).
- Substitutos ("Ver substitutos", `services/substituteService`): lista curada em `exercise_substitutes` (curadoria atual: `migration_exercise_substitutes_v2.sql`). Regra: substituto é exercício **diferente** (outro equipamento para o mesmo movimento ou outro movimento para o mesmo músculo), no máximo uma variação de cada movimento por lista, nunca o mesmo exercício com outro nome. O app também nunca mostra duas animações iguais nem nomes repetidos (`distinctSubstitutes`). Exercício novo no catálogo → incluir na curadoria.
- Personal (`migration_coach.sql`): qualquer usuário vira personal (`profiles.coach_code`); aluno entra por código/link `/convite/CODE` (`coachInvite.ts` guarda o código até o login, `PendingInviteHost` pergunta). Um personal por aluno (`coach_students`). O personal usa as **mesmas telas** do aluno com `studentId` na rota: `CoachProgram` → `MyWorkoutScreen`, `StudentProgress` → `ProgressScreen` (somente leitura). O aluno continua podendo editar o próprio treino.
- Tutorial guiado (`migration_guided_tour.sql`): `profiles.tours_seen` (contas antigas marcadas como vistas). Passo sem alvo na tela é pulado; elemento novo importante → novo passo em `TOURS` com textos `tour*` nos 4 idiomas.
- Vídeos do personal — **desligado** (`FEATURES.coachVideos = false`, migração ainda não aplicada; motivo: limites do Supabase grátis). Para ligar: aplicar `migration_exercise_videos.sql` e virar a chave. Detalhes: bucket privado `exercise-videos` (pasta = id do personal, 50 MB, mp4/mov/webm), tabela `exercise_videos` (1 por personal por exercício). Só a lista "quais exercícios têm vídeo" é carregada (cache); o arquivo é pedido por URL assinada (1 h) ao tocar em "Ver vídeo". Domínio do Supabase está em `media-src` da CSP.
- Instalação (PWA): `utils/installEnvironment` classifica o ambiente (instalado, navegador interno, iOS Safari/outro, Android com/sem prompt, computador). O guia abre sozinho só depois de um treino concluído ("Agora não" = 7 dias, "Não mostrar mais" = nunca, em `localStorage`), pelo item em Configurações, pelo último passo do tutorial da Home e, para convite aberto em navegador interno, pelo banner leve `InstallInviteBanner`. O "Copiar link" mantém o convite (`/convite/CODE`). Sem analytics: eventos saem como `CustomEvent('fit:analytics')` (`trackInstallEvent`). Service worker `public/sw.js` mínimo (navegação sempre pela rede; `index.html` guardado só para offline) — não transformar em cache-first sem plano de atualização.
- Admin global (`role = 'admin'`) só para o catálogo de exercícios (sem tela; via SQL). `/admin` redireciona para a área do personal.
- Dívidas: DDL de `exercise_library` não está no repo.
