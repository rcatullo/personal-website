import supabase from 'app/utils/supabase/client';
import { Post } from './types'

export async function getPosts(): Promise<Post[]> {
  const { data: posts, error } = await supabase
    .from('posts')
    .select('*')
    .eq('published', true)
    .order('published_at', { ascending: false });

  if (error || !posts) {
    throw new Error('Error fetching posts: ' + error);
  }

  return posts as Post[];
}

// Server-side only: callers must verify the admin first (see
// app/api/posts/route.ts). Never import this from a client component —
// drafts must not be readable with the anon key.
export async function getDrafts(): Promise<Post[]> {
  const { data: drafts, error } = await supabase
    .from('posts')
    .select('*')
    .eq('published', false)
    .order('updated_at', { ascending: false });

  if (error || !drafts) {
    throw new Error('Error fetching drafts: ' + error);
  }

  return drafts as Post[];
}

export async function getPostBySlug(slug: string): Promise<Post> {
  const { data: post, error } = await supabase
    .from('posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .single();

  if (error || !post) {
    throw new Error('Error fetching post by slug: ' + error);
  }

  return post as Post;
}

export async function getContentById(id: number): Promise<string> {
  const { data, error } = await supabase
    .from('content')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    throw new Error('Error fetching content by ID: ' + error);
  }

  return data.markdown;
}

export async function getPostById(id: number): Promise<Post> {
  const { data: post, error } = await supabase
    .from('posts')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !post) {
    throw new Error('Error fetching post by ID: ' + error);
  }

  return post as Post;
}

