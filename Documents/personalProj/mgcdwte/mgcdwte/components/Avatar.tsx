interface AvatarProps {
  name: string | null;
  username: string;
  url: string | null;
  size?: 'sm' | 'md';
}

export default function Avatar({ name, username, url, size = 'md' }: AvatarProps) {
  const dims = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm';
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={`${dims} rounded-full object-cover shrink-0`} />
  ) : (
    <span className={`${dims} rounded-full bg-orange-100 text-orange-700 flex items-center justify-center font-bold shrink-0`}>
      {(name ?? username).charAt(0).toUpperCase()}
    </span>
  );
}
