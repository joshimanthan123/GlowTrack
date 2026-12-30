import React, { useState, useEffect } from 'react';

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl'
};

const ROLE_GRADIENTS = {
  doctor: 'from-violet-600 to-indigo-600 text-white',
  admin: 'from-purple-600 to-pink-600 text-white',
  pharmacist: 'from-emerald-600 to-teal-600 text-white',
  patient: 'from-blue-600 to-cyan-600 text-white'
};

export const ProfileAvatar = ({
  user = null,
  src = '',
  name = '',
  role = '',
  size = 'sm',
  className = ''
}) => {
  const imageUrl = src || user?.profileImage || '';
  const displayName = name || user?.name || 'User';
  const displayRole = (role || user?.role || 'patient').toLowerCase();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'U';

  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const gradCls = ROLE_GRADIENTS[displayRole] || ROLE_GRADIENTS.patient;

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={`${displayName} avatar`}
        onError={() => setImgError(true)}
        className={`${sizeCls} rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${displayName} default avatar`}
      className={`${sizeCls} rounded-full bg-gradient-to-br ${gradCls} flex items-center justify-center font-extrabold uppercase shrink-0 shadow-sm ${className}`}
    >
      {initials}
    </div>
  );
};
