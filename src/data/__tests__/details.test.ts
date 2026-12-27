import { expect, it } from 'vitest';
import loaders from 'virtual:entity-details';
import { HEROES, TOWERS } from '..';
import { getEntityHubGraph } from '../../engine/synergyEngine';
import { filterDetails } from '../details';

function ids(items: readonly { id: string }[]) {
  return items.map(item => item.id);
}

it.each([...HEROES, ...TOWERS])('preserves $id progression and ordered hub filters', async entity => {
  const { default: details } = await loaders[entity.id]();
  expect(details.entity).toEqual(entity);
  for (const chimpsMode of [false, true]) {
    for (const includeClassWideMk of [false, true]) {
      for (let mask = 0; mask < 8; mask++) {
        const neighborTypes = (['tower', 'hero', 'mk'] as const).filter((_, i) => mask & (1 << i));
        const hub = getEntityHubGraph(entity.id, { chimpsMode, includeClassWideMk, neighborTypes })!;
        const result = filterDetails(details, chimpsMode, includeClassWideMk, neighborTypes);
        expect(ids(result.nodes)).toEqual(ids(hub.nodes));
        expect(ids(result.edges)).toEqual(ids(hub.edges));
        expect(ids(result.applicableClassAndGlobalMks)).toEqual(ids(hub.applicableClassAndGlobalMks));
        expect(result.classWideMkCount).toBe(hub.classWideMkCount);
      }
    }
  }
});
