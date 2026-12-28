import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { getNodeById } from '../data';
import type { TowerNode } from '../data/types';
import { TowerUpgradesSection } from './TowerUpgradesSection';

afterEach(cleanup);

it('tracks the builder and suppresses selected Knowledge in CHIMPS', () => {
  const tower = getNodeById('tower:dart-monkey') as TowerNode;
  const { rerender } = render(<TowerUpgradesSection tower={tower} chimpsMode={false} />);
  const knowledge = screen.getByLabelText('Monkey Knowledge');
  fireEvent.change(knowledge, { target: { value: 'Extra Dart Pops' } });
  const pierce = () => within(screen.getByRole('row', { name: /Pierce/ })).getAllByRole('cell')[1];
  expect(pierce()).toHaveTextContent('3');
  fireEvent.click(screen.getByLabelText('Top path tier 1'));
  expect(pierce()).toHaveTextContent('4');
  rerender(<TowerUpgradesSection tower={tower} chimpsMode />);
  expect(knowledge).toBeDisabled();
  expect(pierce()).toHaveTextContent('3');
});

it('recalculates edited stats and restores the snapshot', () => {
  const tower = getNodeById('tower:dart-monkey') as TowerNode;
  render(<TowerUpgradesSection tower={tower} chimpsMode={false} />);
  fireEvent.click(screen.getByText('Edit base stats'));
  fireEvent.change(screen.getByLabelText('Base Damage'), { target: { value: '12' } });
  fireEvent.change(screen.getByLabelText('Alchemist'), { target: { value: 'Berserker Brew' } });
  expect(screen.getByRole('row', { name: /Damage/ })).toHaveTextContent('13');
  fireEvent.click(screen.getByText('Restore preset'));
  expect(screen.getByRole('row', { name: /Damage/ })).toHaveTextContent('Damage12');
});
