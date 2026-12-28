import type { TabAttachState } from "../types";

type SnapshotProvider = () => TabAttachState;

const providers = new Map<string, SnapshotProvider>();
const detachingTabIds = new Set<string>();

export function registerTabSnapshotProvider(
  tabId: string,
  provider: SnapshotProvider
): () => void {
  providers.set(tabId, provider);
  return () => {
    if (providers.get(tabId) === provider) {
      providers.delete(tabId);
    }
  };
}

export function captureTabSnapshot(tabId: string): TabAttachState {
  const fn = providers.get(tabId);
  return fn ? fn() : { alreadyConnected: false };
}

export function markTabDetaching(tabId: string): void {
  detachingTabIds.add(tabId);
}

export function consumeTabDetaching(tabId: string): boolean {
  return detachingTabIds.delete(tabId);
}
