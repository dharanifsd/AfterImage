import type { RedisStoreClient, RedisTxClient } from './core/dailyStore.ts';

export type FailureHooks = {
  shouldFailHSetNX?: () => boolean;
  shouldFailSet?: () => boolean;
  shouldFailPlayerTx?: () => boolean;
  shouldFailCommunityField?: (field: string) => boolean;
  shouldFailMarkComplete?: () => boolean;
};

export const createTestableRedis = (
  hooks: FailureHooks = {}
): RedisStoreClient => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();

  const getHash = (key: string): Map<string, string> => {
    let map = hashes.get(key);
    if (!map) {
      map = new Map<string, string>();
      hashes.set(key, map);
    }
    return map;
  };

  return {
    get: async (key) => strings.get(key),
    set: async (key, value, options) => {
      if (options?.nx) {
        if (strings.has(key)) {
          return '';
        }
        strings.set(key, value);
        return 'OK';
      }
      if (hooks.shouldFailSet?.()) {
        throw new Error('Simulated Redis set failure');
      }
      strings.set(key, value);
      return 'OK';
    },
    del: async (...keys) => {
      for (const key of keys) {
        strings.delete(key);
        hashes.delete(key);
      }
    },
    hGet: async (key, field) => hashes.get(key)?.get(field),
    hGetAll: async (key) => {
      const map = hashes.get(key);
      if (!map) {
        return {};
      }
      const record: Record<string, string> = {};
      for (const [field, value] of map.entries()) {
        record[field] = value;
      }
      return record;
    },
    hSet: async (key, fieldValues) => {
      if (
        key.startsWith('afterimage:contrib:') &&
        'complete' in fieldValues &&
        hooks.shouldFailMarkComplete?.()
      ) {
        throw new Error('Simulated mark complete failure');
      }
      const map = getHash(key);
      let added = 0;
      for (const [field, value] of Object.entries(fieldValues)) {
        if (!map.has(field)) {
          added += 1;
        }
        map.set(field, value);
      }
      return added;
    },
    hSetNX: async (key, field, value) => {
      if (hooks.shouldFailHSetNX?.()) {
        throw new Error('Simulated Redis hSetNX failure');
      }
      const map = getHash(key);
      if (map.has(field)) {
        return 0;
      }
      map.set(field, value);
      return 1;
    },
    hIncrBy: async (key, field, increment) => {
      const map = getHash(key);
      const current = Number.parseInt(map.get(field) ?? '0', 10);
      const next = current + increment;
      map.set(field, String(next));
      return next;
    },
    watch: async () => {
      const ops: Array<() => void> = [];
      let isPlayerTx = false;
      let communityField: string | null = null;

      const tx: RedisTxClient = {
        multi: async () => undefined,
        hSet: async (key, fieldValues) => {
          if (key.startsWith('afterimage:user:') && key.endsWith(':stats')) {
            isPlayerTx = true;
          }
          ops.push(() => {
            const map = getHash(key);
            for (const [field, value] of Object.entries(fieldValues)) {
              map.set(field, value);
            }
          });
          return tx;
        },
        hIncrBy: async (key, field, increment) => {
          if (key.startsWith('afterimage:community:')) {
            communityField = field;
          }
          ops.push(() => {
            const map = getHash(key);
            const current = Number.parseInt(map.get(field) ?? '0', 10);
            map.set(field, String(current + increment));
          });
          return tx;
        },
        exec: async () => {
          if (isPlayerTx && hooks.shouldFailPlayerTx?.()) {
            throw new Error('Simulated player stats transaction failure');
          }
          if (
            communityField !== null &&
            hooks.shouldFailCommunityField?.(communityField)
          ) {
            throw new Error(`Simulated failure on ${communityField}`);
          }
          for (const op of ops) {
            op();
          }
          return [];
        },
        discard: async () => {
          ops.length = 0;
        },
      };

      return tx;
    },
  };
};
