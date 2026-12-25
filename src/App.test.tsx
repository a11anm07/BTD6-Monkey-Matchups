import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
});

describe('BTD6 Synergy Atlas UI Integration', () => {
  it('renders BTD6 Synergy Atlas, v58.1 badge, and default Network Map view cleanly', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /BTD6 Synergy Atlas/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('v58.1')).toBeInTheDocument();

    const networkMapBtn = screen.getByRole('button', { name: /Network Map/i });
    expect(networkMapBtn).toHaveAttribute('aria-pressed', 'true');

    const canvas = screen.getByTestId('synergy-graph-canvas');
    expect(canvas).toBeInTheDocument();
    expect(canvas).toHaveAttribute('data-preset', 'all');

    const countsPill = screen.getByTestId('dataset-counts-pill');
    expect(countsPill).toHaveTextContent('27 Monkeys');
    expect(countsPill).toHaveTextContent('18 Heroes');
    expect(countsPill).toHaveTextContent('145 MK');
  });

  it('clicking Heroes ↔ MK preset updates the active preset and renders Hero ↔ MK graph state', () => {
    render(<App />);

    const heroesMkBtn = screen.getByRole('button', { name: /Heroes ↔ MK/i });
    fireEvent.click(heroesMkBtn);

    expect(heroesMkBtn).toHaveAttribute('aria-pressed', 'true');

    const canvas = screen.getByTestId('synergy-graph-canvas');
    expect(canvas).toHaveAttribute('data-preset', 'heroes-mk');

    const heroNodes = canvas.querySelectorAll('[data-node-type="hero"]');
    const mkNodes = canvas.querySelectorAll('[data-node-type="mk"]');
    const towerNodes = canvas.querySelectorAll('[data-node-type="tower"]');

    expect(heroNodes.length).toBe(18);
    expect(mkNodes.length).toBeGreaterThan(0);
    expect(towerNodes.length).toBe(0);
  });

  it('toggling CHIMPS Mode activates MK Disabled state and hides MK nodes from search, graph, and counts', () => {
    render(<App />);

    const chimpsBtn = screen.getByRole('button', { name: /CHIMPS Mode/i });
    expect(chimpsBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(chimpsBtn);

    expect(chimpsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('MK Disabled')).toBeInTheDocument();

    const countsPill = screen.getByTestId('dataset-counts-pill');
    expect(countsPill).toHaveTextContent('0 MK');

    const canvas = screen.getByTestId('synergy-graph-canvas');
    expect(canvas.querySelectorAll('[data-node-type="mk"]').length).toBe(0);

    // Search for an MK name in CHIMPS mode — should yield no MK options
    const searchInput = screen.getByRole('combobox', { name: /Search entities/i });
    fireEvent.change(searchInput, { target: { value: 'There Can Be Only One' } });
    expect(screen.getByText(/No matching Heroes or Monkeys/i)).toBeInTheDocument();
  });

  it('searching "Adora" and clicking autocomplete opens InspectorDrawer with Vengeful Adora, There Can Be Only One, and Super Monkey synergies', () => {
    render(<App />);

    const searchInput = screen.getByRole('combobox', { name: /Search entities/i });
    fireEvent.change(searchInput, { target: { value: 'Adora' } });

    const listbox = screen.getByRole('listbox');
    const adoraOption = within(listbox).getByRole('option', { name: /Adora/i });
    fireEvent.click(adoraOption);

    const inspector = screen.getByLabelText('Entity Inspector');
    expect(inspector).toBeInTheDocument();
    expect(within(inspector).getByRole('heading', { name: 'Adora' })).toBeInTheDocument();
    expect(within(inspector).getAllByText(/Vengeful Adora/i).length).toBeGreaterThan(0);
    expect(within(inspector).getAllByText(/There Can Be Only One/i).length).toBeGreaterThan(0);
    expect(within(inspector).getAllByText(/Super Monkey/i).length).toBeGreaterThan(0);
  });

  it('switching to Synergy Matrix renders Cross-Matrix cells and switching to Synergy Directory renders sortable synergy rows', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Synergy Matrix/i }));

    // Default sub-tab is Cross-Matrix (Heroes × Monkeys)
    const crossMatrixBtn = screen.getByRole('button', { name: /Cross-Matrix/i });
    expect(crossMatrixBtn).toHaveAttribute('aria-pressed', 'true');

    // Adora ↔ Super Monkey cell should be populated
    const adoraSuperCell = screen.getByTestId(
      'matrix-cell-hero:adora__tower:super-monkey',
    );
    expect(adoraSuperCell).toBeInTheDocument();
    expect(adoraSuperCell).toHaveTextContent('S');

    // Switch to Synergy Directory
    const directoryBtn = screen.getByRole('button', { name: /Synergy Directory/i });
    fireEvent.click(directoryBtn);
    expect(directoryBtn).toHaveAttribute('aria-pressed', 'true');

    // Verify sortable column headers & rendered rows
    const titleSortBtn = screen.getByRole('button', {
      name: /Synergy & Mechanism/i,
    });
    expect(titleSortBtn).toBeInTheDocument();

    const rows = screen.getAllByRole('row');
    expect(rows.length).toBeGreaterThan(20);

    // Click sort by title and confirm rows remain rendered cleanly
    fireEvent.click(titleSortBtn);
    expect(screen.getAllByRole('row').length).toBe(rows.length);
  });

  it('switching to Squad Builder, selecting Obyn Greenfoot + Druid + Skywarden + Auto-Pick Best MK renders active synergies and 9-badge coverage checklist', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Squad Builder/i }));

    // Select Hero: Obyn Greenfoot
    const obynBtn = screen.getByRole('button', {
      name: /Obyn Greenfoot/i,
      pressed: false,
    });
    fireEvent.click(obynBtn);
    expect(obynBtn).toHaveAttribute('aria-pressed', 'true');

    // Select 2 Towers: Druid & Skywarden
    const druidBtn = screen.getByRole('button', { name: /^Druid$/i, pressed: false });
    const skywardenBtn = screen.getByRole('button', { name: /^Skywarden$/i, pressed: false });
    fireEvent.click(druidBtn);
    fireEvent.click(skywardenBtn);

    expect(druidBtn).toHaveAttribute('aria-pressed', 'true');
    expect(skywardenBtn).toHaveAttribute('aria-pressed', 'true');

    // Click Auto-Pick Best MK
    fireEvent.click(screen.getByRole('button', { name: /Auto-Pick Best MK/i }));

    // Active synergies & score should be populated (> 0)
    const activeEdgeCount = Number(
      screen.getByTestId('squad-active-edge-count').textContent,
    );
    const synergyScore = Number(
      screen.getByTestId('squad-synergy-score').textContent,
    );
    expect(activeEdgeCount).toBeGreaterThan(0);
    expect(synergyScore).toBeGreaterThan(0);

    // Verify all 9 coverage badges exist
    const checklist = screen.getByTestId('coverage-checklist');
    const expectedBadges = [
      'Camo',
      'Lead',
      'Purple',
      'DDT',
      'MOAB',
      'Economy',
      'Buff',
      'Debuff',
      'Cooldown',
    ];
    for (const label of expectedBadges) {
      expect(within(checklist).getByText(label)).toBeInTheDocument();
    }
    const coveredCount = checklist.querySelectorAll('[data-covered="true"]').length;
    expect(coveredCount).toBe(9);
  });

  it('shows CHIMPS + MK-only preset banner with quick actions and keeps TopBar & Synergy Directory counts consistent', () => {
    render(<App />);

    // Activate Heroes ↔ MK preset
    fireEvent.click(screen.getByRole('button', { name: /Heroes ↔ MK/i }));

    // TopBar and Synergy Directory must report the exact same edge count (61)
    const countsPill = screen.getByTestId('dataset-counts-pill');
    expect(countsPill).toHaveTextContent('61 Synergies');

    fireEvent.click(screen.getByRole('button', { name: /Synergy Matrix/i }));
    const directoryCount = screen.getByTestId('directory-edge-count');
    expect(directoryCount).toHaveTextContent('61');

    // Return to Network Map and enable CHIMPS Mode while on Heroes ↔ MK
    fireEvent.click(screen.getByRole('button', { name: /Network Map/i }));
    fireEvent.click(screen.getByRole('button', { name: /CHIMPS Mode/i }));

    const banner = screen.getByTestId('chimps-mk-preset-banner');
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveTextContent(
      /Monkey Knowledge is disabled in CHIMPS Mode/i,
    );

    // Quick-action switches cleanly to Heroes ↔ Monkeys
    fireEvent.click(within(banner).getByRole('button', { name: /Heroes ↔ Monkeys/i }));
    expect(screen.queryByTestId('chimps-mk-preset-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('synergy-graph-canvas')).toHaveAttribute(
      'data-preset',
      'heroes-towers',
    );
  });

  it('assigns explicit id and name attributes to form controls across views', () => {
    const { container } = render(<App />);

    const assertAllInputsHaveIdAndName = () => {
      const inputs = container.querySelectorAll('input, select, textarea');
      expect(inputs.length).toBeGreaterThan(0);
      for (const el of inputs) {
        expect(el.getAttribute('id')).toBeTruthy();
        expect(el.getAttribute('name')).toBeTruthy();
      }
    };

    // Network Map (TopBar search + FilterSidebar checkbox)
    assertAllInputsHaveIdAndName();

    // Synergy Matrix -> Synergy Directory search
    fireEvent.click(screen.getByRole('button', { name: /Synergy Matrix/i }));
    fireEvent.click(screen.getByRole('button', { name: /Synergy Directory/i }));
    assertAllInputsHaveIdAndName();

    // Squad Builder (hero, monkey, MK search + MK checkboxes)
    fireEvent.click(screen.getByRole('button', { name: /Squad Builder/i }));
    assertAllInputsHaveIdAndName();
  });
});
