import { ArrowRight, ArrowUpRight, BookOpen, GitPullRequest, ScanSearch, ShieldCheck } from 'lucide-react';
import WingField from './WingField';
import Playground from './Playground';
import { PublicNav, PublicFooter, docs } from './PublicNav';

export default function Home() {
  const id = process.env.NEXT_PUBLIC_GA_ID?.trim();
  const gaId = id && /^G-[A-Z0-9]+$/.test(id) ? id : undefined;

  return (
    <div className="vx-public">
      {gaId && (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
          <script
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`,
            }}
          />
        </>
      )}

      <PublicNav />
      <main>
        <section className="vx-width vx-hero">
          <div className="vx-copy">
            <div className="vx-eyebrow">Policy as code for AI agents</div>
            <h1>
              Control what
              <br />
              <em>AI agents do.</em>
            </h1>
            <p>
              Set rules for tool calls, pause risky actions for human approval, and audit what your agents
              actually did.
            </p>
            <div className="vx-cta">
              <a className="vx-btn" href="/login?mode=signup">
                Start for free <ArrowRight size={18} />
              </a>
              <a className="vx-btn quiet" href={docs}>
                <BookOpen size={17} />
                Read the docs
              </a>
            </div>
            <small>
              50 free credits <span>·</span> No credit card required
            </small>
          </div>
          <WingField />
        </section>
        <Playground />
        <section className="vx-width vx-explain">
          <div className="vx-eyebrow">Python SDK</div>
          <h2>From tool call to audit trail</h2>
          <div className="vx-integrate">
            <div>
              <article>
                <ShieldCheck />
                <div>
                  <h3>Enforce your own rules</h3>
                  <p>
                    Push a YAML policy to your project. The guard checks the tool and its arguments before
                    execution.
                  </p>
                </div>
              </article>
              <article>
                <GitPullRequest />
                <div>
                  <h3>Bring a person into the loop</h3>
                  <p>Review the proposed action in the dashboard. An approval permits one matching retry.</p>
                </div>
              </article>
              <article>
                <ScanSearch />
                <div>
                  <h3>Check the outcome</h3>
                  <p>
                    Send a trace for an AI audit. Correct questionable verdicts to give future audits more
                    context.
                  </p>
                </div>
              </article>
            </div>
            <div className="vx-terminal">
              <a href="https://pypi.org/project/verbox/">
                $ pip install verbox <ArrowUpRight size={17} />
              </a>
              <pre>
                <b>from</b> verbox <b>import</b> guard, trace{'\n\n'}
                <em>@guard</em>(agent_id="ops"){'\n'}
                <em>@trace</em>(agent_id="ops"){'\n'}
                <b>def</b> scale_cluster(replicas: int):{'\n'} <b>return</b> cluster.scale(replicas)
              </pre>
              <a href="/docs/quickstart">
                Configure a project and policy <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
