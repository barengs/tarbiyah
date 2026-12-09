import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

const TOOLTIP_OFFSET = 8;

const ARROW_CLASSES = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-slate-900 border-x-transparent border-b-transparent border-4',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-slate-900 border-x-transparent border-t-transparent border-4',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-slate-900 border-y-transparent border-r-transparent border-4',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-slate-900 border-y-transparent border-l-transparent border-4',
};

export default function Tooltip({
    content,
    children,
    position = 'top',
    maxWidth = 'max-w-[260px]',
    className = '',
}) {
    const triggerRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState({
        top: 0,
        left: 0,
        placement: position,
    });

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();

        let placement = position;
        if (placement === 'top' && rect.top < 90) {
            placement = 'bottom';
        } else if (placement === 'bottom' && window.innerHeight - rect.bottom < 90) {
            placement = 'top';
        }

        let top = 0;
        let left = 0;

        if (placement === 'top') {
            top = rect.top - TOOLTIP_OFFSET;
            left = rect.left + rect.width / 2;
        } else if (placement === 'bottom') {
            top = rect.bottom + TOOLTIP_OFFSET;
            left = rect.left + rect.width / 2;
        } else if (placement === 'left') {
            top = rect.top + rect.height / 2;
            left = rect.left - TOOLTIP_OFFSET;
        } else {
            top = rect.top + rect.height / 2;
            left = rect.right + TOOLTIP_OFFSET;
        }

        if (placement === 'top' || placement === 'bottom') {
            left = Math.max(140, Math.min(window.innerWidth - 140, left));
        }

        setCoords({ top, left, placement });
    }, [position]);

    useEffect(() => {
        if (!open) return;
        updatePosition();

        const handleReposition = () => updatePosition();
        window.addEventListener('scroll', handleReposition, true);
        window.addEventListener('resize', handleReposition);
        return () => {
            window.removeEventListener('scroll', handleReposition, true);
            window.removeEventListener('resize', handleReposition);
        };
    }, [open, updatePosition]);

    if (!content) {
        return children;
    }

    const transformClass =
        coords.placement === 'top'
            ? '-translate-x-1/2 -translate-y-full'
            : coords.placement === 'bottom'
              ? '-translate-x-1/2'
              : coords.placement === 'left'
                ? '-translate-x-full -translate-y-1/2'
                : '-translate-y-1/2';

    const arrowClass = ARROW_CLASSES[coords.placement] || ARROW_CLASSES.top;

    return (
        <>
            <span
                ref={triggerRef}
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                className={`inline-flex ${className}`}
            >
                {children}
            </span>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        role="tooltip"
                        style={{ top: coords.top, left: coords.left }}
                        className={`fixed z-[9999] pointer-events-none ${transformClass} w-max ${maxWidth} px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-normal leading-relaxed shadow-xl text-left whitespace-normal`}
                    >
                        {content}
                        <span className={`absolute w-0 h-0 ${arrowClass}`} />
                    </div>,
                    document.body
                )}
        </>
    );
}
