export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface ReactiveValueStore<T> {
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  getRaw: () => string | null;
  write: (value: T) => void;
  restoreRaw: (raw: string | null) => void;
}

interface CreateReactiveValueStoreOptions<T> {
  key: string;
  storage?: KeyValueStorage | null;
  fallback: T;
  parse: (raw: string) => T;
  serialize?: (value: T) => string;
  errorLabel: string;
}

export function createBrowserStorage(): KeyValueStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

export function createMemoryStorage(
  initialEntries: Record<string, string> = {}
): KeyValueStorage {
  const map = new Map<string, string>(Object.entries(initialEntries));

  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    }
  };
}

export function createReactiveValueStore<T>({
  key,
  storage,
  fallback,
  parse,
  serialize = JSON.stringify,
  errorLabel
}: CreateReactiveValueStoreOptions<T>): ReactiveValueStore<T> {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined;
  let cachedValue: T = fallback;

  const resolveStorage = (): KeyValueStorage | null =>
    storage === undefined ? createBrowserStorage() : storage;

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const getRaw = (): string | null => {
    const activeStorage = resolveStorage();
    if (!activeStorage) {
      return null;
    }

    try {
      return activeStorage.getItem(key);
    } catch (error) {
      console.error(`Error reading ${errorLabel}:`, error);
      return null;
    }
  };

  const getSnapshot = (): T => {
    const raw = getRaw();
    if (raw === cachedRaw) {
      return cachedValue;
    }

    cachedRaw = raw;
    if (raw === null) {
      cachedValue = fallback;
      return cachedValue;
    }

    try {
      cachedValue = parse(raw);
    } catch (error) {
      console.error(`Error parsing ${errorLabel}:`, error);
      cachedValue = fallback;
    }

    return cachedValue;
  };

  const write = (value: T): void => {
    const activeStorage = resolveStorage();
    const serialized = serialize(value);

    if (activeStorage) {
      try {
        activeStorage.setItem(key, serialized);
      } catch (error) {
        console.error(`Error saving ${errorLabel}:`, error);
        throw new Error(`Failed to save ${errorLabel} to local storage`, {
          cause: error
        });
      }
    }

    cachedRaw = serialized;
    cachedValue = value;
    notify();
  };

  const restoreRaw = (raw: string | null): void => {
    const activeStorage = resolveStorage();

    if (activeStorage) {
      try {
        if (raw === null) {
          activeStorage.removeItem(key);
        } else {
          activeStorage.setItem(key, raw);
        }
      } catch (error) {
        console.error(`Error restoring ${errorLabel}:`, error);
      }
    }

    cachedRaw = undefined;
    notify();
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);

    const isBrowserLocalStorage =
      typeof window !== "undefined" && resolveStorage() === window.localStorage;

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || event.key !== key) {
        return;
      }

      cachedRaw = undefined;
      listener();
    };

    if (isBrowserLocalStorage) {
      window.addEventListener("storage", handleStorageEvent);
    }

    return () => {
      listeners.delete(listener);
      if (isBrowserLocalStorage) {
        window.removeEventListener("storage", handleStorageEvent);
      }
    };
  };

  return {
    getSnapshot,
    getServerSnapshot: () => fallback,
    subscribe,
    getRaw,
    write,
    restoreRaw
  };
}
