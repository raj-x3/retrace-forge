import { kvs } from '@forge/kvs';
import type { KeyValueDriver } from './repository';

export const forgeKvsDriver: KeyValueDriver = {
  async get<T>(key: string): Promise<T | undefined> {
    return await kvs.get<T>(key);
  },
  async set<T>(key: string, value: T): Promise<void> {
    await kvs.set(key, value);
  },
  async delete(key: string): Promise<void> {
    await kvs.delete(key);
  },
};
