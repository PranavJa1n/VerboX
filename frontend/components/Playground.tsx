'use client';

import { useState } from 'react';
import { Ban, Check, RotateCcw, UserRoundCheck } from 'lucide-react';

export default function Playground() {
  const [count, setCount] = useState(14);
  const [review, setReview] = useState(false);
  const status = count > 10 ? (review ? 'Review required' : 'Blocked') : 'Allowed';
  const Icon = count <= 10 ? Check : review ? UserRoundCheck : Ban;
  return (
    <section id="playground" className="vx-width play">
      <div className="play-title">
        <h2>Policy playground</h2>
        <span className="vx-tag">Local simulation</span>
        <button
          onClick={() => {
            setCount(14);
            setReview(false);
          }}
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      <div className="play-body">
        <div>
          <label htmlFor="capacity">01 &nbsp; Agent request</label>
          <code>
            scale_cluster(<b>{count}</b>)
          </code>
          <input
            id="capacity"
            type="range"
            min="1"
            max="20"
            value={count}
            onChange={(e) => setCount(+e.target.value)}
            aria-label="Requested replicas"
          />
          <p>Drag to change the replica count.</p>
        </div>
        <div>
          <span>02 &nbsp; Policy rule</span>
          <code>
            replicas <b>&gt;</b> 10
          </code>
          <div className="play-switch">
            <button aria-pressed={!review} onClick={() => setReview(false)}>
              Block
            </button>
            <button aria-pressed={review} onClick={() => setReview(true)}>
              Ask a human
            </button>
          </div>
          <p>Choose what happens above the limit.</p>
        </div>
        <div aria-live="polite">
          <span>03 &nbsp; Decision</span>
          <strong className={count <= 10 ? 'pass' : review ? 'review' : ''}>
            <Icon size={21} />
            {status}
          </strong>
          <p>
            {count <= 10
              ? 'Within the limit. The tool can run.'
              : review
                ? 'The tool waits for a reviewer to approve this exact request.'
                : 'The request exceeds 10 replicas. The tool never runs.'}
          </p>
        </div>
      </div>
    </section>
  );
}
