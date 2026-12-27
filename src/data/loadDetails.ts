import loaders from 'virtual:entity-details';
import type { EntityDetails } from './details';

type Sections = typeof import('../components/EntityDetailSections').EntityDetailSections;
interface DetailPage {
  Sections: Sections;
  details: EntityDetails;
}

const loaded = new Map<string, DetailPage>();
const pending = new Map<string, Promise<DetailPage>>();

export function getLoadedDetails(id: string) {
  return loaded.get(id);
}

// Start code and data together. A pointer press, navigation and effect can
// share the same in-flight request, while revisits render synchronously.
export function loadDetails(id: string) {
  const existing = pending.get(id);
  if (existing) return existing;
  const request = Promise.all([import('../components/EntityDetailSections'), loaders[id]()])
    .then(([{ EntityDetailSections }, { default: details }]) => {
      const page = { Sections: EntityDetailSections, details };
      loaded.set(id, page);
      return page;
    })
    .finally(() => pending.delete(id));
  pending.set(id, request);
  return request;
}

export function preloadDetails(id: string) {
  if (!loaded.has(id)) void loadDetails(id).catch(() => {
    // Navigation handles retries and displays the error if loading still fails.
  });
}
