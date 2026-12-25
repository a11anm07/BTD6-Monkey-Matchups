import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  window.location.hash = '';
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
});

describe('BTD6 Synergy Atlas Your Turn UI', () => {
  it('renders Heroes above Monkeys in 2-col mobile / 3-col desktop BTD6 level cards with 5 medals', () => {
    render(<App />);

    const heroesSection = screen.getByTestId('heroes-section');
    const monkeysSection = screen.getByTestId('monkeys-section');
    expect(heroesSection).toBeInTheDocument();
    expect(monkeysSection).toBeInTheDocument();

    // Heroes section appears before Monkeys section in document order
    expect(
      heroesSection.compareDocumentPosition(monkeysSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const heroesGrid = screen.getByTestId('heroes-grid');
    const monkeysGrid = screen.getByTestId('monkeys-grid');
    expect(heroesGrid.className).toContain('grid-cols-2');
    expect(heroesGrid.className).toContain('lg:grid-cols-3');
    expect(monkeysGrid.className).toContain('grid-cols-2');
    expect(monkeysGrid.className).toContain('lg:grid-cols-3');

    expect(heroesGrid.querySelectorAll('[data-entity-type="hero"]').length).toBe(18);
    expect(monkeysGrid.querySelectorAll('[data-entity-type="tower"]').length).toBe(27);

    // Check Dart Monkey card shows title, price, category, synergy count, 5 medals, and portrait slot
    const dartCard = screen.getByTestId('entity-card-tower:dart-monkey');
    expect(within(dartCard).getByText('Dart Monkey')).toBeInTheDocument();
    expect(within(dartCard).getByTestId('entity-price-tower:dart-monkey')).toHaveTextContent(
      '$200',
    );
    expect(within(dartCard).getByText('Primary')).toBeInTheDocument();
    expect(within(dartCard).getByText(/\d+ synergies/i)).toBeInTheDocument();
    expect(within(dartCard).getByTestId('card-medals').children.length).toBe(5);
    expect(
      within(dartCard).queryByTestId('portrait-blank') ||
        within(dartCard).queryByTestId('portrait-image'),
    ).toBeTruthy();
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

  it('cycles category filters with previous/next arrow buttons and quick dots', () => {
    render(<App />);

    const nextBtn = screen.getByRole('button', { name: 'Next category' });
    const prevBtn = screen.getByRole('button', { name: 'Previous category' });

    fireEvent.click(nextBtn);
    expect(screen.getByRole('button', { name: 'Heroes' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('monkeys-section')).not.toBeInTheDocument();

    fireEvent.click(prevBtn);
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('heroes-section')).toBeInTheDocument();
    expect(screen.getByTestId('monkeys-section')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Magic' }));
    expect(screen.getByRole('button', { name: 'Magic' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('entity-card-tower:wizard-monkey')).toBeInTheDocument();
    expect(screen.queryByTestId('entity-card-tower:dart-monkey')).not.toBeInTheDocument();
  });

  it('opens Dart Monkey detail page with centered synergy map, all 15 upgrades, Paragon, and crosspaths', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('entity-card-tower:dart-monkey'));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Dart Monkey' }),
    ).toBeInTheDocument();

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
    expect(within(mapSection).getAllByText(/Super Monkey Fan Club|Sharp Shots|Come On Everybody!/i).length).toBeGreaterThan(0);

    // All 3 paths x 5 tiers rendered
    expect(screen.getByTestId('upgrade-path-top').querySelectorAll('button').length).toBe(5);
    expect(screen.getByTestId('upgrade-path-middle').querySelectorAll('button').length).toBe(5);
    expect(screen.getByTestId('upgrade-path-bottom').querySelectorAll('button').length).toBe(5);

    // Paragon card present
    expect(screen.getByTestId('paragon-card')).toHaveTextContent('Apex Plasma Master');

    // Interactive Crosspath Builder updates on clicking a Tier-5 build card
    fireEvent.click(screen.getByTestId('tier5-build-5-2-0'));
    expect(screen.getByTestId('active-crosspath-code')).toHaveTextContent('5-2-0');

    // Expand all 63 valid crosspaths table
    fireEvent.click(screen.getByRole('button', { name: /All 63 Valid Crosspaths/i }));
    expect(screen.getByRole('columnheader', { name: /Crosspath/i })).toBeInTheDocument();

    // Back button returns to catalog
    fireEvent.click(screen.getByRole('button', { name: /All Towers & Heroes/i }));
    expect(screen.getByTestId('heroes-grid')).toBeInTheDocument();
  });

  it('opens Adora detail page with MK synergies, all 20 levels, and CHIMPS toggle removing MK', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('entity-card-hero:adora'));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Adora' }),
    ).toBeInTheDocument();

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
