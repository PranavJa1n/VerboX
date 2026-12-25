import { Contact, LegalPage } from '@/components/LegalPage';

export const metadata = {
  title: 'Terms of service | VerboX',
  description: 'The rules for using VerboX.',
  alternates: { canonical: '/terms' },
};

export default function Terms() {
  return (
    <LegalPage
      title="Terms of service"
      intro="These terms apply when you use the VerboX website, API or hosted service. By creating an account, you agree to them. If you do not agree, please do not use VerboX."
    >
      <h2>Your account</h2>
      <ul>
        <li>Give an email address that belongs to you, and keep your password and API keys private.</li>
        <li>You are responsible for what happens through your account and keys. Tell us quickly if one is exposed.</li>
        <li>If you are under 18, use VerboX only with permission from a parent or guardian.</li>
      </ul>

      <h2>What VerboX does and does not do</h2>
      <p>
        VerboX checks tool calls that you connect through its SDK against the policies you write. It cannot see or stop
        actions that do not pass through the SDK. AI audits can be wrong or miss problems. VerboX supports your own
        testing, access limits and human judgement, and does not replace them.
      </p>

      <h2>Fair use</h2>
      <p>Do not use VerboX to:</p>
      <ul>
        <li>break the law or harm other people</li>
        <li>access accounts, systems or data without permission</li>
        <li>overload, attack or bypass the limits of the service</li>
        <li>create many accounts to collect free credits</li>
        <li>send personal or confidential data that you have no right to share</li>
      </ul>

      <h2>Your content</h2>
      <p>
        Your policies, tool data and notes remain yours. You allow us to store and process them only to run VerboX, as
        described in our <a href="/privacy">privacy policy</a>.
      </p>

      <h2>Credits</h2>
      <p>
        AI audits and comparisons use credits. Failed audits are refunded as credits. Free credits have no cash value
        and cannot be transferred. If you buy credits, the price and any refund terms are agreed with you before you
        pay.
      </p>

      <h2>Open-source code</h2>
      <p>
        The VerboX source code is available under the MIT licence. That licence covers the code. These terms cover the
        service we host.
      </p>

      <h2>Availability</h2>
      <p>
        VerboX is an early product. Features may change, and the service may be interrupted. It is provided “as is”,
        without promises that it will always be available or free of errors.
      </p>

      <h2>Responsibility</h2>
      <p>
        As far as the law allows, the VerboX team is not responsible for indirect losses, lost data or actions taken by
        your agents or tools. Nothing here removes rights that the law does not allow us to limit.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop at any time and ask us to delete your account. We may suspend an account that breaks these terms
        or puts others at risk.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms and will change the date above when we do. Questions? Email <Contact />.
      </p>
    </LegalPage>
  );
}
