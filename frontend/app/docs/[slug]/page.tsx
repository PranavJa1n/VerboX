import { notFound } from 'next/navigation';
import { pages } from '../library';
import Article, { metadataFor } from '../Article';

type Props = { params: Promise<{ slug: string }> };
const guides = pages.slice(1);

export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

async function guideFor({ params }: Props) {
  const { slug } = await params;
  return guides.find((guide) => guide.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  return metadataFor(await guideFor(props));
}

export default async function GuidePage(props: Props) {
  return <Article page={await guideFor(props)} />;
}
