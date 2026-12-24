import { docs } from './PublicNav';
export default function Footer() {
  return (
    <footer className="flex flex-wrap justify-center gap-6 py-6 text-xs text-charcoal-muted border-t border-cream-border">
      <span>VerboX</span>
      <a href={docs}>SDK docs</a>
      <a href="/pricing">Pricing</a>
      <a href="/billing">Billing</a>
      <a href="/docs/credits#portal-activity">How active time is measured</a>
    </footer>
  );
}
