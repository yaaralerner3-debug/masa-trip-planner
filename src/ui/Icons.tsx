const P = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconX = () => <svg {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IconHeart = () => <svg {...P} fill="currentColor" stroke="none"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" /></svg>;
export const IconQuestion = () => <svg {...P}><path d="M9.2 9a3 3 0 1 1 4.2 2.8c-.9.4-1.4 1.1-1.4 2.1v.6" /><circle cx="12" cy="18.3" r=".6" fill="currentColor" /></svg>;
export const IconStar = () => <svg {...P} fill="currentColor" stroke="none"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>;
export const IconUndo = () => <svg {...P}><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>;
export const IconInfo = () => <svg {...P}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.1" /></svg>;
export const IconLock = ({ open }: { open?: boolean }) => <svg {...P} width={16} height={16}><rect x="5" y="11" width="14" height="9" rx="2" /><path d={open ? 'M8 11V8a4 4 0 0 1 7.5-2' : 'M8 11V8a4 4 0 0 1 8 0v3'} /></svg>;
export const IconClose = () => <svg {...P} width={20} height={20}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IconPin = () => <svg {...P} width={16} height={16}><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>;
export const IconExt = () => <svg {...P} width={14} height={14}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>;
