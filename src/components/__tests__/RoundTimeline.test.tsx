import { debuts } from '../../data/bloonDebuts';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../App';
import { getCatalogEntity } from '../../data/catalog';
import { bloonName, counters, rounds, threats } from '../../data/rounds';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

it('covers every standard round with positive spawn counts and linked tower advice', () => {
  expect(rounds).toHaveLength(100);
  rounds.forEach((round, i) => {
    expect(round.round).toBe(i + 1);
    expect(Object.keys(round.counts).length).toBeGreaterThan(0);
    for (const count of Object.values(round.counts)) {
      expect(typeof count === "number" && Number.isInteger(count) && count > 0).toBe(true);
    }
    expect(counters(round).length).toBeGreaterThan(0);
    for (const { id } of counters(round)) expect(getCatalogEntity(id)?.nodeType).toBe('tower');
  });
  expect(rounds[62].counts).toEqual({ Ceramic: 122, Lead: 75 });
  expect(rounds[97].counts).toEqual({ BfbFortified: 30, Zomg: 8 });
  expect(threats[90]).toBe('First DDTs');
});

it('opens from the catalog, updates threats and respects both bounds', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: /Round threat timeline/ }));
  expect(await screen.findByText('1 × MOAB')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Round 1' }));
  expect(screen.getByLabelText('Previous round')).toBeDisabled();
  fireEvent.click(screen.getByLabelText('Round 99, Fortified DDTs'));
  expect(screen.getByText('9 × Fortified Camo DDT')).toBeInTheDocument();
  expect(screen.getByText(/Monkey Intelligence Bureau/)).toHaveAttribute('href', '#/entity/tower%3Amonkey-village');
  fireEvent.click(screen.getByLabelText('Next round'));
  expect(screen.getByText('1 × BAD')).toBeInTheDocument();
  expect(screen.getByLabelText('Next round')).toBeDisabled();
  fireEvent.click(screen.getByText('Back to catalog'));
  expect(await screen.findByText('Heroes & Monkeys')).toBeInTheDocument();
});

it('distinguishes Super Ceramic children from direct spawns and preserves modifiers', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: /Round threat timeline/ }));
  fireEvent.click(await screen.findByLabelText('Round 80, First ZOMG'));
  expect(screen.queryByText(/The Bloon Solver/)).toBeNull();
  fireEvent.click(screen.getByLabelText('Round 81, Super Ceramics begin'));
  expect(screen.getByText('17 × BFB')).toBeInTheDocument();
  expect(screen.queryByText(/× .*Super Ceramic/)).toBeNull();
  expect(screen.getByText(/including those inside blimps/)).toBeInTheDocument();
  expect(screen.getByText(/The Bloon Solver/)).toHaveAttribute('href', '#/entity/tower%3Aglue-gunner');
  fireEvent.click(screen.getByLabelText(/^Round 83,/));
  for (const modifier of ['', 'Regrow ', 'Fortified ']) {
    expect(screen.getByText('40 × ' + modifier + 'Super Ceramic')).toBeInTheDocument();
  }
  fireEvent.click(screen.getByLabelText(/^Round 91,/));
  expect(screen.getByText('100 × Fortified Super Ceramic')).toBeInTheDocument();
});

it('steps back through the timeline and preserves browser Forward', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<App />);
  fireEvent.click(screen.getByText(/Round threat timeline/));
  await screen.findByText('1 × MOAB');
  fireEvent.click(screen.getByLabelText('Round 99, Fortified DDTs'));
  fireEvent.click(screen.getByText(/Monkey Intelligence Bureau/));
  await screen.findByRole('heading', { name: 'Monkey Village', level: 1 });
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(await screen.findByText('9 × Fortified Camo DDT')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Escape' });
  await screen.findByText('Heroes & Monkeys');
  window.history.forward();
  expect(await screen.findByText('9 × Fortified Camo DDT')).toBeInTheDocument();
});

it('leaves Escape to dialogs and falls back to the catalog on direct links', () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  window.history.replaceState(null, '', '#/rounds');
  render(<App />);
  const help = document.querySelector('dialog')!;
  help.setAttribute('open', '');
  fireEvent.keyDown(help, { key: 'Escape' });
  expect(window.location.hash).toBe('#/rounds');
  help.removeAttribute('open');
  fireEvent.keyDown(window, { key: 'Escape', repeat: true });
  expect(window.location.hash).toBe('#/rounds');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.getByText('Heroes & Monkeys')).toBeInTheDocument();
  expect(window.location.hash).toBe('#/');
});

it('shows each direct variant exactly once on its earliest round', () => {
  const seen = new Set<string>();
  rounds.forEach(({ counts, round }, index) => {
    const names = Object.keys(counts).map(type => bloonName(type, round));
    expect(debuts[index].map(entry => entry.name)).toEqual(names.filter(name => !seen.has(name)));
    names.forEach(name => seen.add(name));
  });
  expect(debuts[44]).toContainEqual(expect.objectContaining({ name: 'Fortified Lead', hp: 4 }));
  expect(debuts[82].map(entry => entry.hp)).toEqual([60, 60, 120]);
  expect(debuts[89]).toHaveLength(2);
  expect(debuts[98][0]).toMatchObject({ name: 'Fortified Camo DDT', hp: 800, speed: 2.64 });
});

it('keeps debut stats tied to the round when revisiting it', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<App />);
  fireEvent.click(screen.getByText(/Round threat timeline/));
  const first = await screen.findByLabelText('First appearances');
  expect(first).toHaveTextContent('200 HP · 1× speed');
  fireEvent.click(screen.getByLabelText(/^Round 63,/));
  expect(screen.queryByLabelText('First appearances')).toBeNull();
  fireEvent.click(screen.getByLabelText(/^Round 40,/));
  expect(screen.getByLabelText('First appearances')).toHaveTextContent('200 HP · 1× speed');
});
