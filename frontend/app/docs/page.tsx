import { pages } from './library';
import Article, { metadataFor } from './Article';

export const metadata = metadataFor(pages[0]);

export default function Introduction() {
  return <Article page={pages[0]} />;
}
