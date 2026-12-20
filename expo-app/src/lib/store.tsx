import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';

import { initialState, recoverStoredState, reduce, type Action } from './state';
import type { Alert, SavedItem, AppState, Politician, Prefs } from './types';
import { upsertQuery } from './queries';
import { applyBackupParts, parseBackup, type BackupPart } from './backup';
import { FEED_KEY, mergeFeedEvents, nextVisit, parseFeedEvents, VISIT_KEY } from './visit';

// Os dados ficam só no aparelho (LGPD), com a mesma chave e formato do PWA.
export const STORAGE_KEY = 'monitor-cidadao:v1';

interface Store {
  state: AppState;
  /** false até os dados salvos serem lidos; evita piscar a tela vazia */
  ready: boolean;
  storageError: 'read' | 'write' | null;
  /** início da visita anterior (null na primeira visita ou sem leitura do marco) */
  previousVisit: string | null;
  /** votos que o Comparador já mostrou neste aparelho; fora do estado salvo e do backup */
  feedEvents: Alert[];
  /** guarda os votos recém-mostrados, sem duplicar o mesmo id */
  rememberFeed: (events: Alert[]) => void;
  retryStorage: () => Promise<boolean>;
  add: (p: Politician) => boolean;
  /** remove e devolve uma função que desfaz, na mesma posição */
  remove: (id: string) => () => void;
  /** guarda os alertas ainda desconhecidos e devolve quantos eram novos */
  addAlerts: (alerts: Alert[]) => number;
  /** guarda ou remove um registro para ler depois; devolve true quando ficou guardado */
  toggleSaved: (item: SavedItem) => boolean;
  removeSaved: (id: string) => void;
  /** salva ou edita a consulta; devolve o id, ou null se o nome está vazio ou o limite foi atingido */
  saveQuery: (name: string, filters: Record<string, string>) => string | null;
  removeQuery: (id: string) => void;
  setPref: (key: keyof Prefs, value: boolean) => void;
  setDomicile: (state: string, city: string) => void;
  /** valida o backup e substitui os dados atuais; devolve o motivo em caso de recusa */
  restore: (json: string, parts?: BackupPart[]) => { ok: true } | { ok: false; error: string };
  purge: () => Promise<boolean>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, undefined, initialState);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<'read' | 'write' | null>(null);
  const [previousVisit, setPreviousVisit] = useState<string | null>(null);
  const [feedEvents, setFeedEvents] = useState<Alert[]>([]);
  const feedRef = useRef<Alert[]>([]);
  const stateRef = useRef(state);
  const readFailed = useRef(true);
  const pendingActions = useRef<Action[]>([]);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const writeVersion = useRef(0);
  useEffect(() => {
    stateRef.current = state;
  });

  const applyAction = useCallback((action: Action) => {
    if (readFailed.current) pendingActions.current.push(action);
    dispatch(action);
  }, []);

  useEffect(() => {
    let alive = true;
    // marco da visita: separado dos dados e do backup; falha aqui só desliga o resumo
    AsyncStorage.getItem(VISIT_KEY)
      .then((raw) => {
        let saved = null;
        try {
          saved = raw ? JSON.parse(raw) : null;
        } catch {
          // marco ilegível: trata como primeira visita
        }
        const visit = nextVisit(saved);
        if (alive) setPreviousVisit(visit.previous);
        return AsyncStorage.setItem(VISIT_KEY, JSON.stringify(visit));
      })
      .catch(() => {});
    AsyncStorage.getItem(FEED_KEY)
      .then((raw) => {
        if (!alive) return;
        const saved = parseFeedEvents(raw);
        const next = mergeFeedEvents(saved, feedRef.current);
        feedRef.current = next;
        setFeedEvents(next);
      })
      .catch(() => {});
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive) return;
        dispatch({ type: 'hydrate', state: recoverStoredState(raw, pendingActions.current) });
        pendingActions.current = [];
        readFailed.current = false;
      })
      .catch(() => {
        if (alive) {
          readFailed.current = true;
          setStorageError('read');
        }
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  // grava a cada mudança, depois de lido o que já havia (senão apagaria os dados antes de carregá-los)
  useEffect(() => {
    if (!ready || readFailed.current) return;
    const version = ++writeVersion.current;
    const json = JSON.stringify(state);
    writeQueue.current = writeQueue.current.catch(() => {}).then(() => AsyncStorage.setItem(STORAGE_KEY, json));
    writeQueue.current.then(
      () => { if (version === writeVersion.current) setStorageError(null); },
      () => { if (version === writeVersion.current) setStorageError('write'); },
    );
  }, [state, ready]);

  const retryStorage = useCallback(async () => {
    if (readFailed.current) {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        dispatch({ type: 'hydrate', state: recoverStoredState(raw, pendingActions.current) });
        pendingActions.current = [];
        readFailed.current = false;
        setStorageError(null);
        return true;
      } catch {
        setStorageError('read');
        return false;
      }
    }
    try {
      await writeQueue.current.catch(() => {});
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current));
      setStorageError(null);
      return true;
    } catch {
      setStorageError('write');
      return false;
    }
  }, []);

  const add = useCallback((p: Politician) => {
    if (stateRef.current.politicians.some((x) => x.id === p.id)) return false;
    applyAction({ type: 'add', politician: p });
    return true;
  }, [applyAction]);

  const remove = useCallback((id: string) => {
    const index = stateRef.current.politicians.findIndex((p) => p.id === id);
    const politician = stateRef.current.politicians[index];
    applyAction({ type: 'remove', id });
    return () => {
      if (politician) applyAction({ type: 'restore', politician, index });
    };
  }, [applyAction]);

  const rememberFeed = useCallback((events: Alert[]) => {
    if (!events.length) return;
    const next = mergeFeedEvents(feedRef.current, events);
    if (next === feedRef.current) return;
    feedRef.current = next;
    setFeedEvents(next);
    AsyncStorage.setItem(FEED_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const addAlerts = useCallback((alerts: Alert[]) => {
    const known = new Set(stateRef.current.alerts.map((a) => a.id));
    const count = alerts.filter((a) => !known.has(a.id)).length;
    const seenAt = new Date().toISOString();
    if (count) applyAction({ type: 'addAlerts', alerts: alerts.map((a) => ({ ...a, seenAt: a.seenAt ?? seenAt })) });
    return count;
  }, [applyAction]);

  const toggleSaved = useCallback((item: SavedItem) => {
    const was = stateRef.current.saved.some((r) => r.id === item.id);
    applyAction({ type: 'toggleSaved', item: { ...item, savedAt: item.savedAt ?? new Date().toISOString() } });
    return !was;
  }, [applyAction]);

  const removeSaved = useCallback((id: string) => applyAction({ type: 'removeSaved', id }), [applyAction]);

  const saveQuery = useCallback((name: string, filters: Record<string, string>) => {
    const next = upsertQuery(stateRef.current.queries, name, filters);
    if (next.id) applyAction({ type: 'saveQuery', queries: next.queries });
    return next.id;
  }, [applyAction]);

  const removeQuery = useCallback((id: string) => applyAction({ type: 'removeQuery', id }), [applyAction]);

  const setPref = useCallback((key: keyof Prefs, value: boolean) => applyAction({ type: 'setPref', key, value }), [applyAction]);

  const setDomicile = useCallback((uf: string, city: string) => applyAction({ type: 'setDomicile', state: uf, city }), [applyAction]);

  const restore = useCallback((json: string, parts?: BackupPart[]) => {
    try {
      const incoming = parseBackup(json);
      const state = parts ? applyBackupParts(stateRef.current, incoming, parts) : incoming;
      applyAction({ type: 'replaceAll', state });
      return { ok: true } as const;
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Backup inválido' } as const;
    }
  }, [applyAction]);

  const purge = useCallback(async () => {
    await writeQueue.current.catch(() => {});
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      await AsyncStorage.removeItem(VISIT_KEY).catch(() => {});
      await AsyncStorage.removeItem(FEED_KEY).catch(() => {});
      setPreviousVisit(null);
      feedRef.current = [];
      setFeedEvents([]);
      readFailed.current = false;
      pendingActions.current = [];
      dispatch({ type: 'purge' });
      setStorageError(null);
      return true;
    } catch {
      setStorageError('write');
      return false;
    }
  }, []);

  const value = useMemo(() => ({ state, ready, storageError, previousVisit, feedEvents, rememberFeed, retryStorage, add, remove, addAlerts, toggleSaved, removeSaved, saveQuery, removeQuery, setPref, setDomicile, restore, purge }), [state, ready, storageError, previousVisit, feedEvents, rememberFeed, retryStorage, add, remove, addAlerts, toggleSaved, removeSaved, saveQuery, removeQuery, setPref, setDomicile, restore, purge]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore precisa estar dentro de <StoreProvider>');
  return s;
}
