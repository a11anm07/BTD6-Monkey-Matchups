import { useState } from 'react';
import type { TowerNode } from '../data/types';
import { attackFor, buffOptions, calculateBuffs, type Stats } from '../engine/buffs';
import type { CrosspathTuple } from '../engine/crosspaths';
import './buffs.css';

const labels = { damage: 'Damage', pierce: 'Pierce', interval: 'Interval (s)', range: 'Range' };
const keys = Object.keys(labels) as (keyof Stats)[];
const format = (value: number | null) => (value === null ? '—' : Number(value.toPrecision(5)));

interface Props {
  tower: TowerNode;
  path: CrosspathTuple;
  chimps: boolean;
}

export function BuffCalculator(props: Props) {
  const { tower, path, chimps } = props;
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [stacks, setStacks] = useState(0);
  const options = buffOptions(tower, path, chimps);
  const attack = attackFor(tower.id, path);
  const unavailable =
    ['tower:banana-farm', 'tower:beast-handler', 'tower:glue-gunner'].includes(tower.id) ||
    (tower.id === 'tower:monkey-village' && path[0] < 5);

  return (
    <section className="builder buffs" aria-label="Buff stacking calculator">
      <div className="spread">
        <h3>
          Buff stacking calculator <span className="code">{path.join('-')}</span>
        </h3>
        {!unavailable && (
          <button
            className="link"
            onClick={() => {
              setChoices({});
              setStacks(0);
            }}
          >
            Clear buffs
          </button>
        )}
      </div>
      {unavailable ? (
        <p>This build’s income, support or special attacks aren’t modeled.</p>
      ) : (
        <>
          <p>
            Choose one per group. Higher tiers include earlier effects. Overclock stacks with
            permanent Ultraboost levels.
          </p>
          <div className="buff-controls">
            {[...new Set(options.map((option) => option.group))].map((group) => {
              const items = options.filter((option) => option.group === group);
              const blocked = items.every((item) => item.blocked);
              return (
                <label key={group}>
                  {group}
                  <select
                    disabled={blocked}
                    value={blocked ? '' : (choices[group] ?? '')}
                    onChange={(event) => setChoices({ ...choices, [group]: event.target.value })}
                  >
                    <option value="">{blocked ? items[0].blocked : 'None'}</option>
                    {items.map((item) => (
                      <option key={item.name} disabled={!!item.blocked} value={item.name}>
                        {item.name}
                        {item.blocked && ' · ' + item.blocked}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <label>
              Ultraboost stacks
              <select value={stacks} onChange={(event) => setStacks(Number(event.target.value))}>
                {Array.from({ length: 11 }, (_, i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </label>
          </div>
          <Results
            village={tower.id === 'tower:monkey-village'}
            key={path.join('')}
            attack={attack}
            stacks={stacks}
            selected={options.filter((item) => choices[item.group] === item.name)}
          />
        </>
      )}
    </section>
  );
}

function Results({
  attack,
  selected,
  stacks,
  village,
}: {
  village: boolean;
  attack: ReturnType<typeof attackFor>;
  selected: ReturnType<typeof buffOptions>;
  stacks: number;
}) {
  const [attackName, damage, pierce, interval, range] = attack ?? ['', null, null, null, null];
  const [editing, setEditing] = useState(!attack);
  const [base, setBase] = useState<Stats>({ damage, pierce, interval, range });
  const { effective, active } = calculateBuffs(base, selected, stacks, village);
  return (
    <>
      <p>
        {attack ? (
          <>
            Bloonology snapshot · <strong>{attackName}</strong> per hit{' '}
            <button
              className="link"
              onClick={() => {
                if (editing) setBase({ damage, pierce, interval, range });
                setEditing(!editing);
              }}
            >
              {editing ? 'Restore preset' : 'Edit base stats'}
            </button>
          </>
        ) : (
          'No preset for this build. Enter unbuffed stats for one standard attack.'
        )}
      </p>
      <table aria-label="Attack stats">
        <thead>
          <tr>
            <th>Stat</th>
            <th>Base</th>
            <th>Effective</th>
          </tr>
        </thead>
        <tbody aria-live="polite">
          {keys.map((key) => (
            <tr key={key}>
              <th scope="row">{labels[key]}</th>
              <td>
                {!editing ? (
                  format(base[key])
                ) : (
                  <input
                    aria-label={'Base ' + labels[key]}
                    defaultValue={base[key] ?? ''}
                    type="number"
                    min="0"
                    step="any"
                    onChange={(event) => {
                      const value = event.target.valueAsNumber;
                      setBase({
                        ...base,
                        [key]: value >= 0 && (key !== 'interval' || value > 0) ? value : null,
                      });
                    }}
                  />
                )}
              </td>
              <td>
                <strong>{format(effective[key])}</strong>
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row">Attacks/s</th>
            <td>{format(base.interval && 1 / base.interval)}</td>
            <td>
              <strong>{format(effective.interval && 1 / effective.interval)}</strong>
            </td>
          </tr>
        </tbody>
      </table>
      {active.map((buff) => (
        <div className="spread" key={buff.group}>
          <strong>{buff.name}</strong>
          <span>
            {keys
              .flatMap((key) =>
                buff[key] === undefined
                  ? []
                  : [
                      (key === 'damage' || key === 'pierce' ? '+' : '×') +
                        format(buff[key]) +
                        ' ' +
                        key,
                    ],
              )
              .join(' · ')}
          </span>
        </div>
      ))}
      <p>
        Damage and pierce add. Interval and range multiply. Assumes active buffs in range. Excludes
        uptime, crits, extra projectiles and target bonuses. — means global or unknown. Presets span
        multiple game versions.
      </p>
    </>
  );
}
