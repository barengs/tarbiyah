import React from 'react';

const POSITION_CLASSES = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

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
    if (!content) {
        return children;
    }

    const posClass = POSITION_CLASSES[position] || POSITION_CLASSES.top;
    const arrowClass = ARROW_CLASSES[position] || ARROW_CLASSES.top;

    return (
        <span className={`relative inline-flex group/tooltip ${className}`}>
            {children}
            <span
                role="tooltip"
                className={`pointer-events-none opacity-0 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100 transition-opacity duration-150 absolute z-50 ${posClass} w-max ${maxWidth} px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-normal leading-relaxed shadow-lg text-left whitespace-normal`}
            >
                {content}
                <span className={`absolute w-0 h-0 ${arrowClass}`} />
            </span>
        </span>
    );
}
