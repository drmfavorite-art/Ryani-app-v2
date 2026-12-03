import React from 'react';

interface CategoryArtProps {
  category: string;
  fotoBase64?: string;
  alt: string;
  className?: string;
  frameClassName?: string;
}

function renderCategorySvg(category: string) {
  const cat = category.toLowerCase();

  if (cat.includes('hijab') || cat.includes('khimar') || cat.includes('scarf')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 16c-17 0-29 12-31 30-2 15-7 34-9 50 13 6 26 9 40 9s27-3 40-9c-2-16-7-35-9-50-2-18-14-30-31-30z" fill="rgba(214,180,108,0.06)" />
        <path d="M44 33c4 10 10 15 16 15s12-5 16-15" />
        <path d="M38 42c6 18 14 28 22 32 8-4 16-14 22-32" strokeOpacity="0.65" />
        <path d="M30 62c10 12 20 18 30 20 10-2 20-8 30-20" strokeOpacity="0.45" />
        <ellipse cx="60" cy="31" rx="13" ry="11" strokeDasharray="2 3" strokeOpacity="0.55" />
      </svg>
    );
  }

  if (cat.includes('outer') || cat.includes('blazer')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M42 20l18 10 18-10 16 10 8 42-13 4-4-28v54H35V48l-4 28-13-4 8-42 16-10z" fill="rgba(214,180,108,0.06)" />
        <path d="M42 20l10 24 8 10 8-10 10-24" />
        <line x1="60" y1="54" x2="60" y2="102" strokeOpacity="0.6" />
        <rect x="40" y="68" width="12" height="14" rx="1.5" strokeOpacity="0.5" />
        <rect x="68" y="68" width="12" height="14" rx="1.5" strokeOpacity="0.5" />
      </svg>
    );
  }

  if (cat.includes('vest')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M43 20l17 12 17-12 11 10c-5 10-5 20 0 28l-2 44H34l-2-44c5-8 5-18 0-28l11-10z" fill="rgba(214,180,108,0.06)" />
        <path d="M43 20l17 30 17-30" />
        <line x1="60" y1="50" x2="60" y2="102" strokeOpacity="0.6" />
        <circle cx="55" cy="64" r="1.5" fill="#d6b46c" />
        <circle cx="55" cy="78" r="1.5" fill="#d6b46c" />
      </svg>
    );
  }

  if (cat.includes('tunik')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M44 20c5 5 11 7 16 7s11-2 16-7l16 10 7 34-12 4-5-22v46H38V46l-5 22-12-4 7-34 16-10z" fill="rgba(214,180,108,0.06)" />
        <line x1="60" y1="27" x2="60" y2="54" />
        <path d="M40 72c12 3 28 3 40 0" strokeOpacity="0.5" strokeDasharray="3 3" />
      </svg>
    );
  }

  if (cat.includes('skirt') || cat.includes('pants') || cat.includes('top')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M42 22h36l4 10H38l4-10z" fill="rgba(214,180,108,0.08)" />
        <path d="M38 32l-12 68h68L82 32H38z" fill="rgba(214,180,108,0.05)" />
        <line x1="50" y1="32" x2="42" y2="100" strokeOpacity="0.45" />
        <line x1="60" y1="32" x2="60" y2="100" strokeOpacity="0.45" />
        <line x1="70" y1="32" x2="78" y2="100" strokeOpacity="0.45" />
      </svg>
    );
  }

  if (cat.includes('aksesori') || cat.includes('bros')) {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="60" cy="60" r="24" fill="rgba(214,180,108,0.06)" />
        <path d="M60 28l7 17 18 2-13 13 3 18-15-9-15 9 3-18-13-13 18-2 7-17z" />
        <circle cx="60" cy="58" r="5" fill="rgba(214,180,108,0.25)" />
      </svg>
    );
  }

  // Default: Gamis / Abaya
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" fill="none" stroke="#d6b46c" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M45 18c4 5 10 7 15 7s11-2 15-7l16 11 9 41-11 3-7-28 11 58c-22 5-44 5-66 0l11-58-7 28-11-3 9-41 16-11z" fill="rgba(214,180,108,0.06)" />
      <path d="M42 50c12 3 24 3 36 0" />
      <path d="M52 51l-5 15M68 51l5 12" strokeOpacity="0.65" />
      <path d="M48 64l-8 38M60 54v50M72 64l8 38" strokeOpacity="0.35" />
    </svg>
  );
}

export const CategoryArt: React.FC<CategoryArtProps> = ({
  category,
  fotoBase64,
  alt,
  className = '',
  frameClassName = '',
}) => {
  if (fotoBase64) {
    return (
      <div className={`relative overflow-hidden bg-[#17191f] ${frameClassName}`}>
        <img
          src={fotoBase64}
          alt={alt}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover ${className}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-gradient-to-b from-[#1a1d24] to-[#121418] p-3 ${frameClassName}`}
      aria-label={alt}
    >
      <div className="w-full h-full flex items-center justify-center">
        {renderCategorySvg(category)}
      </div>
    </div>
  );
};
