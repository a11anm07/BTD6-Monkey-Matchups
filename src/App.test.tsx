import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  window.location.hash = '';
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BTD6 Synergy Atlas', () => {
  it('shows all heroes followed by monkeys, with portraits, base prices and synergy counts', () => {
    render(<App />);
    const heroes = screen.getByTestId('heroes-grid');
    const monkeys = screen.getByTestId('monkeys-grid');
    expect(heroes.compareDocumentPosition(monkeys) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(heroes.querySelectorAll('[data-entity-type="hero"]')).toHaveLength(18);
    expect(monkeys.querySelectorAll('[data-entity-type="tower"]')).toHaveLength(27);
    const dart = screen.getByTestId('entity-card-tower:dart-monkey');
    expect(dart).toHaveTextContent('Dart Monkey');
    expect(dart).toHaveTextContent('Primary');
    expect(dart).toHaveTextContent('$200');
    expect(dart).toHaveTextContent(/\d+ synergies/i);
    expect(dart.querySelector('img')).toHaveAttribute('src', '/images/towers/dart-monkey.webp');
  });

  it('filters Heroes and Monkeys live with search and explicit input id/name attributes', () => {
    const { container } = render(<App />);

    const inputs = container.querySelectorAll('input');
    expect(inputs.length).toBeGreaterThan(0);
    for (const el of inputs) {
      expect(el.getAttribute('id')).toBeTruthy();
      expect(el.getAttribute('name')).toBeTruthy();
    }

    const search = screen.getByRole('textbox', { name: /Search heroes or monkeys/i });
    fireEvent.change(search, { target: { value: 'Adora' } });

    expect(screen.getByTestId('entity-card-hero:adora')).toBeInTheDocument();
    expect(screen.queryByTestId('entity-card-tower:dart-monkey')).not.toBeInTheDocument();
  });

  it('focuses search on "/" key outside inputs without hijacking typing inside inputs', () => {
    render(<App />);
    const search = screen.getByRole('textbox', { name: /Search heroes or monkeys/i });
    expect(document.activeElement).not.toBe(search);

    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(search);

    fireEvent.change(search, { target: { value: 'Dart' } });
    const innerEvent = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
    search.dispatchEvent(innerEvent);
    expect(innerEvent.defaultPrevented).toBe(false);
  });

  it('filters catalog cards when clicking category filter pills', () => {
    render(<App />);

    const primaryPill = screen.getByRole('button', { name: 'Primary' });
    fireEvent.click(primaryPill);

    expect(primaryPill).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('heroes-section')).not.toBeInTheDocument();
    expect(screen.getByTestId('entity-card-tower:dart-monkey')).toBeInTheDocument();
    expect(screen.queryByTestId('entity-card-tower:wizard-monkey')).not.toBeInTheDocument();
  });

  it('retains the category, search, view and sort when returning to the catalog', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Heroes' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cost' } });
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    const prices = [
      ...screen.getByTestId('heroes-grid').querySelectorAll('[data-testid^="entity-price-"]'),
    ].map((el) => Number(el.textContent?.replace(/[^0-9]/g, '')));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Adora' } });
    fireEvent.click(screen.getByTestId('entity-card-hero:adora'));
    fireEvent.click(screen.getByRole('button', { name: 'Synergy milestones only' }));
    expect(screen.queryByTestId('hero-level-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('hero-level-7')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /All Towers/ }));
    expect(screen.getByRole('textbox')).toHaveValue('Adora');
    expect(screen.getByRole('combobox')).toHaveValue('cost');
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Heroes' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves favorites across visits, removes entries, and recovers from empty filters', () => {
    const page = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Adora to favorites' }));
    page.unmount();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    expect(screen.getByTestId('heroes-grid').children).toHaveLength(1);
    expect(screen.queryByTestId('monkeys-grid')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Adora from favorites' }));
    expect(screen.getByText('No favorites yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Browse all/ }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzzzzzzz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByTestId('monkeys-grid').children).toHaveLength(27);
  });

  it('filters graph partners and opens a direct synergy from the list', () => {
    window.location.hash = '#/entity/hero%3Aadora';
    render(<App />);
    const map = within(screen.getByTestId('entity-synergy-map-section'));
    const panel = within(map.getByTestId('hub-inspector-card'));
    fireEvent.click(panel.getAllByRole('button')[0]);
    expect(panel.getByText('Source')).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: 'Direct synergies' }));
    fireEvent.click(map.getByRole('button', { name: /^Monkey Knowledge/ }));
    expect(
      map.getByTestId('synergy-graph-canvas').querySelector('[data-node-type="mk"]'),
    ).toBeNull();
    expect(map.getByRole('checkbox')).toBeDisabled();
  });

  it('opens Dart Monkey detail page with centered synergy map, all 15 upgrades, Paragon, and crosspaths', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('entity-card-tower:dart-monkey'));

    expect(screen.getByRole('heading', { level: 1, name: 'Dart Monkey' })).toBeInTheDocument();

    // Centered synergy map includes Dart Monkey + MK + Towers
    const mapSection = screen.getByTestId('entity-synergy-map-section');
    expect(mapSection).toBeInTheDocument();
    const graphCanvas = within(mapSection).getByTestId('synergy-graph-canvas');
    expect(graphCanvas.querySelector('[data-node-id="tower:dart-monkey"]')).toBeTruthy();
    expect(graphCanvas.querySelectorAll('[data-node-type="mk"]').length).toBeGreaterThan(0);
    expect(graphCanvas.querySelectorAll('[data-node-type="tower"]').length).toBeGreaterThan(0);

    // Expanding All Direct Synergies accordion reveals the full list
    const directToggle = within(mapSection).getByRole('button', {
      name: /All Direct Synergies/i,
    });
    expect(directToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(directToggle);
    expect(directToggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(mapSection).getAllByText(/Super Monkey Fan Club|Sharp Shots|Come On Everybody!/i)
        .length,
    ).toBeGreaterThan(0);

    // All 3 paths x 5 tiers rendered
    expect(screen.getByTestId('upgrade-path-top').querySelectorAll('button').length).toBe(5);
    expect(screen.getByTestId('upgrade-path-middle').querySelectorAll('button').length).toBe(5);
    expect(screen.getByTestId('upgrade-path-bottom').querySelectorAll('button').length).toBe(5);

    // Paragon card present
    expect(screen.getByTestId('paragon-card')).toHaveTextContent('Apex Plasma Master');

    // Interactive Crosspath Builder updates on clicking a Tier-5 build card
    fireEvent.click(screen.getByTestId('tier5-build-5-2-0'));
    expect(screen.getByTestId('active-crosspath-code')).toHaveTextContent('5-2-0');

    const total = screen.getByTestId('active-crosspath-total').textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Hard' }));
    expect(screen.getByTestId('active-crosspath-total').textContent).not.toBe(total);

    // Expand all 63 valid crosspaths table
    fireEvent.click(screen.getByRole('button', { name: /All 63 Valid Crosspaths/i }));
    expect(screen.getByRole('columnheader', { name: /Crosspath/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '0-0-5' }));
    expect(screen.getByTestId('active-crosspath-code')).toHaveTextContent('0-0-5');

    // Back button returns to catalog
    fireEvent.click(screen.getByRole('button', { name: /All Towers & Heroes/i }));
    expect(screen.getByTestId('heroes-grid')).toBeInTheDocument();
  });

  it('opens Adora detail page with MK synergies, all 20 levels, and CHIMPS toggle removing MK', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('entity-card-hero:adora'));

    expect(screen.getByRole('heading', { level: 1, name: 'Adora' })).toBeInTheDocument();

    const mapSection = screen.getByTestId('entity-synergy-map-section');
    expect(within(mapSection).getAllByText(/There Can Be Only One/i).length).toBeGreaterThan(0);
    expect(within(mapSection).getAllByText(/Super Monkey/i).length).toBeGreaterThan(0);

    // All 20 levels rendered
    const levelsSection = screen.getByTestId('hero-levels-section');
    for (let lvl = 1; lvl <= 20; lvl += 1) {
      expect(within(levelsSection).getByTestId(`hero-level-${lvl}`)).toBeInTheDocument();
    }

    // CHIMPS toggle hides MK nodes from the synergy map
    const chimpsBtn = screen.getByRole('button', { name: /CHIMPS Mode/i });
    fireEvent.click(chimpsBtn);
    expect(chimpsBtn).toHaveAttribute('aria-pressed', 'true');
    const graphCanvas = within(mapSection).getByTestId('synergy-graph-canvas');
    expect(graphCanvas.querySelectorAll('[data-node-type="mk"]').length).toBe(0);
  });
});
