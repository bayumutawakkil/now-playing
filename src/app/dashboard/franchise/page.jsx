import { redirect } from 'next/navigation';
import { DEFAULT_FRANCHISE_SLUG } from '@/data/franchises';

export default function FranchiseIndexPage() {
  redirect(`/dashboard/franchise/${DEFAULT_FRANCHISE_SLUG}`);
}
