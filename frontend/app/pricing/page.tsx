import { cookies } from 'next/headers';
import { ArrowRight, GraduationCap, Layers3, Sprout } from 'lucide-react';
import { PublicNav, PublicFooter } from '@/components/PublicNav';

export const metadata = {
  title: 'Pricing and student credits | VerboX',
  alternates: { canonical: '/pricing' },
};

export default async function Pricing() {
  const signedIn = Boolean((await cookies()).get('verbox_token'));
  const plans = [
    {
      name: 'Starter',
      price: '50 free credits',
      icon: Sprout,
      action: signedIn ? 'View balance' : 'Start for free',
      href: signedIn ? '/billing' : '/login?mode=signup',
      text: 'Every new account gets a one-time balance. Try the SDK and review your first audits without a card.',
    },
    {
      name: 'Top up',
      price: 'Custom quote',
      icon: Layers3,
      action: 'Request credits',
      href: '/billing',
      text: 'Choose the credits you need. We’ll email a quote and arrange payment directly. Credits appear after confirmation.',
    },
    {
      name: 'Students',
      price: 'Free credits',
      icon: GraduationCap,
      action: 'Apply as a student',
      href: '/billing?student=1',
      text: 'Building a class project or researching agent safety? Tell us about your school and project. We review each application individually.',
    },
  ];
  return (
    <div className="vx-public">
      <PublicNav signedIn={signedIn} />
      <main className="vx-width price-page">
        <div className="vx-eyebrow">Pricing</div>
        <h1>
          Pay for <em>AI audits.</em>
        </h1>
        <p>Policy checks and human approvals stay free, even when your credits run out.</p>
        <div className="price-grid">
          {plans.map(({ name, price, icon: Icon, text, action, href }) => (
            <article key={name}>
              <h2>
                <Icon size={20} />
                {name}
              </h2>
              <strong>{price}</strong>
              <p>{text}</p>
              <a href={href} className={'vx-btn ' + (name === 'Top up' ? '' : 'quiet')}>
                {action}
                <ArrowRight size={16} />
              </a>
            </article>
          ))}
        </div>
        <h2>What does a credit cover?</h2>
        <p>
          One credit covers one AI audit of a tool call or one AI comparison of two claims. Completing a trace
          can use up to eight additional credits for comparisons. Failed model calls are refunded.
        </p>
        <p>
          There’s no subscription, automatic charge or online checkout. At zero credits, new audits and trace
          ingestion pause until you top up.
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}
