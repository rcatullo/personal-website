import Link from 'next/link';
import { formatDate } from 'app/utils/format_date';

interface PostListRowProps {
  href: string;
  date: string;
  title: string;
}

export function PostListRow({ href, date, title }: PostListRowProps) {
  return (
    <Link className="flex flex-col space-y-1 mb-4" href={href}>
      <div className="w-full flex flex-col md:flex-row space-x-0 md:space-x-2">
        <p className="text-muted dark:text-muted-on-dark w-[100px] tabular-nums">
          {formatDate(date, false)}
        </p>
        <p className="text-strong dark:text-strong-on-dark tracking-tight">
          {title}
        </p>
      </div>
    </Link>
  );
}
