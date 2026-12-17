import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import PostCard from '../components/PostCard';

export default function PostPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { data, error, isLoading } = useQuery({
    queryKey: ['post', id],
    queryFn: () => api(`/posts/${id}`),
  });

  if (isLoading) return <p className="muted page-status">Opening post…</p>;
  if (error) {
    return (
      <section className="empty">
        <h1>Post not found</h1>
        <p className="muted">{error.message}</p>
        <Link to="/" className="btn">
          Back to the feed
        </Link>
      </section>
    );
  }

  return (
    <section className="stack">
      <PostCard
        post={data.post}
        onChange={(next) => queryClient.setQueryData(['post', id], { post: next })}
        onDelete={() => queryClient.removeQueries({ queryKey: ['post', id] })}
      />
    </section>
  );
}
