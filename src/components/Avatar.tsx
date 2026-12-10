interface AvatarProps {
  avatar: string
  name: string
  size?: 'sm' | 'md' | 'lg'
}

export function Avatar({ avatar, name, size = 'md' }: AvatarProps) {
  const isImage =
    avatar.startsWith('http://') ||
    avatar.startsWith('https://') ||
    avatar.startsWith('data:image/')

  const className =
    size === 'md' ? 'avatar-circle' : `avatar-circle ${size}`

  return (
    <div className={className} aria-hidden="true">
      {isImage ? (
        <img src={avatar} alt={name} />
      ) : (
        <span>{avatar || name.slice(0, 1) || '📘'}</span>
      )}
    </div>
  )
}
