import { PostForm } from '../../../components/drafting/post_form';

export const metadata = {
  title: 'New Post',
  description: 'Upload a new post to the stacks.',
};

export const revalidate = 0;

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostForm params={{ id: Number(id) }} />;
}
