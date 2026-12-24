'use client';

import { useState } from 'react';
import { Ban, Check, UserRoundCheck } from 'lucide-react';
import WingField from '@/components/WingField';
import s from './docs.module.css';

const outcomes = [
  { label: 'Allow', count: 6, condition: 'Up to 10 replicas', icon: Check, color: '#6ee2ad', y: 20 },
  { label: 'Review', count: 14, condition: '11–20 replicas', icon: UserRoundCheck, color: '#ffac63', y: 50 },
  { label: 'Block', count: 24, condition: 'Over 20 replicas', icon: Ban, color: '#ff8883', y: 80 },
];

// Mirrors the quickstart YAML for positive replica counts. No requests leave the browser.
export default function PolicyDemo() {
  const [count, setCount] = useState(14);
  const decision = outcomes[count > 20 ? 2 : count > 10 ? 1 : 0];
  return (
    <figure className={s.demo} aria-label="Interactive policy example">
      <div className={s.flow}>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M25 50 H48" stroke="#ff893b" />
          {outcomes.map((outcome) => (
            <path
              key={outcome.label}
              d={`M49 50 H59 C68 50 64 ${outcome.y} 73 ${outcome.y} H80`}
              stroke={outcome === decision ? outcome.color : '#52443a'}
            />
          ))}
        </svg>
        <div className={s.request}>
          <span>Tool call</span>
          <code>
            scale_cluster(<b>{count}</b>)
          </code>
        </div>
        <WingField />
        {outcomes.map(({ icon: Icon, label, count: sample, y, color, condition }) => (
          <button
            key={label}
            className={s.outcome}
            style={{ top: y + '%', color }}
            aria-pressed={decision.label === label}
            title={'Try ' + sample + ' replicas · ' + condition}
            onClick={() => setCount(sample)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <figcaption>
        <label htmlFor="replicas">
          Replicas <b>{count}</b>
        </label>
        <input
          type="range"
          id="replicas"
          min="1"
          max="30"
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          style={{ background: `linear-gradient(to right,#ff843d ${((count - 1) * 100) / 29}%,#423f3d 0)` }}
        />
        <span className={s.local}>
          <i />
          Local simulation
        </span>
        <output htmlFor="replicas" className="sr-only">
          {decision.label} · {decision.condition}
        </output>
      </figcaption>
    </figure>
  );
}
