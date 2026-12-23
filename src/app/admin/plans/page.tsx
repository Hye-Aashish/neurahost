import { redirect } from 'next/navigation';

/** Plans are managed on the services page. This address is kept for old bookmarks. */
export default function AdminPlansPage() {
  redirect('/admin/services');
}
