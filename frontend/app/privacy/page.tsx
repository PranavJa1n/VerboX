import { Contact, LegalPage } from '@/components/LegalPage';

export const metadata = {
  title: 'Privacy policy | VerboX',
  description: 'What VerboX collects, why, who processes it and how to have it deleted.',
  alternates: { canonical: '/privacy' },
};

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="VerboX is run by the VerboX team. This page explains what we collect when you use the website, the API and the Python SDK, and what we do with it."
    >
      <h2>What we collect</h2>
      <ul>
        <li>
          <b>Your account:</b> username, email address, a hashed password and when you accepted our terms. We
          never store the password itself.
        </li>
        <li>
          <b>Google or GitHub sign-in:</b> your account ID there, your verified email address and, for GitHub, your
          username. We use the provider’s access token once to read these details and do not store it.
        </li>
        <li>
          <b>Agent activity:</b> agent and tool names, the inputs and results of tools you connect with the SDK,
          timings, policy decisions, approvals, audit results and your review notes.
        </li>
        <li>
          <b>Projects and policies</b> that you create.
        </li>
        <li>
          <b>Credits:</b> your balance, usage history and anything you write in a credit request.
        </li>
        <li>
          <b>Dashboard use:</b> when you were last active and an estimate of active time.
        </li>
        <li>
          <b>Security records:</b> short-lived, scrambled records of sign-in attempts, used to stop password guessing.
        </li>
      </ul>
      <p>
        Tool inputs and results are stored as your agent sends them. Do not send passwords, payment details, health
        records or other sensitive personal information through connected tools.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To sign you in, keep your account secure, and send verification codes and password reset emails.</li>
        <li>To check tool calls against your policies, run audits and show the results to you.</li>
        <li>To count credits, answer credit requests and give support.</li>
        <li>To understand how much VerboX is used and fix problems.</li>
      </ul>
      <p>We do not sell your data or use it for advertising.</p>

      <h2>Google user data</h2>
      <p>
        If you sign in with Google, we receive your basic profile and email address. We use your Google account ID and
        email address only to create your VerboX account and sign you in. VerboX’s use of information received from
        Google APIs follows the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including its Limited Use requirements.
      </p>

      <h2>Who processes it for us</h2>
      <ul>
        <li>
          <b>Microsoft Azure</b> hosts our API and databases. Its OpenAI service runs the AI audits, so the tool inputs
          and results being audited are sent to it.
        </li>
        <li>
          <b>Vercel</b> hosts the website.
        </li>
        <li>
          <b>Resend</b> delivers verification codes and password reset emails.
        </li>
        <li>
          <b>Google Analytics</b> may measure visits to our home page.
        </li>
        <li>
          <b>Google and GitHub</b> confirm your identity if you choose to sign in with them.
        </li>
      </ul>
      <p>
        These services may process data outside your country, including in the United States. VerboX administrators can
        see account details, activity times and credit records. Team members who maintain our database can technically
        access everything stored in it, including tool inputs and results. We may also share information if the law
        requires it.
      </p>

      <h2>Cookies</h2>
      <p>
        We use one cookie to keep you signed in for up to 12 hours, and short-lived cookies while you sign up or
        sign in with Google or GitHub. Your light or dark theme choice is saved in your browser. Google Analytics may set its own
        cookies on the home page.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep account and agent activity records until you ask us to delete them. Unfinished sign-ups are
        removed automatically after about 15 minutes. Password reset links stop working after 30 minutes, and their
        records are then removed automatically.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask for a copy of your data, a correction, or deletion of your account and its records. Email{' '}
        <Contact /> from the address on your account. We aim to finish within 30 days. You can remove VerboX’s access
        at any time in your Google or GitHub account settings.
      </p>

      <h2>Security</h2>
      <p>
        Connections are encrypted, passwords and API keys are stored only in hashed form, and each account’s records
        are kept separate. No online service can promise perfect security. If you find a problem, please email us.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We will update this page and its date when our practices change. For any privacy question, email <Contact />.
      </p>
    </LegalPage>
  );
}
