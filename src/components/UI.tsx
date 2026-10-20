import { ReactNode, type MouseEventHandler } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({ children, className, id, ...props }: { children: ReactNode; className?: string; id?: string; [key: string]: any }) {
  return (
    <div id={id} className={cn("bg-white border border-slate-200 overflow-hidden rounded-md", className)} {...props}>
      {children}
    </div>
  );
}

export function Button({ 
  children, 
  className, 
  variant = 'primary',
  size = 'md',
  onClick,
  type = 'button',
  disabled,
  id,
  title
}: { 
  children: ReactNode; 
  className?: string; 
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  onClick?: MouseEventHandler<HTMLButtonElement>;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  id?: string;
  title?: string;
}) {
  const variants = {
    primary: "bg-slate-900 text-white hover:bg-slate-800",
    secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
    outline: "border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900",
    danger: "bg-red-50 text-red-600 hover:bg-red-100",
  };

  const sizes = {
    sm: "px-2 py-1 text-[10px] h-7",
    md: "px-3 py-1.5 text-[11px] h-8",
    lg: "px-4 py-2 text-[12px] h-9",
  };

  return (
    <button 
      id={id}
      title={title}
      onClick={onClick}
      type={type}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1 font-semibold rounded-md transition-all focus:outline-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export function Badge({ children, variant = 'neutral', className, ...props }: { children: ReactNode; variant?: 'neutral' | 'success' | 'warning' | 'error' | 'info'; className?: string; [key: string]: any }) {
  const variants = {
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-100",
    warning: "bg-amber-50 text-amber-700 border-amber-100",
    error: "bg-red-50 text-red-700 border-red-100",
    info: "bg-blue-50 text-blue-700 border-blue-100",
  };

  return (
    <span className={cn("px-1.5 py-0.5 rounded-md text-[8px] font-bold border uppercase tracking-wide whitespace-nowrap", variants[variant], className)} {...props}>
      {children}
    </span>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <table className="w-full text-left border-collapse">
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <th className={cn("px-2 py-1.5 text-[9px] font-bold text-slate-500 uppercase tracking-wide border-b border-slate-200 bg-slate-50 whitespace-nowrap", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <td className={cn("px-2 py-1.5 text-[10px] text-slate-650 border-b border-slate-100 align-middle", className)}>
      {children}
    </td>
  );
}

export function DataValue({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("font-mono text-xs tabular-nums text-slate-800", className)}>
      {children}
    </span>
  );
}

export function Label({ children, className, htmlFor }: { children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("text-[8px] font-bold text-slate-400 uppercase tracking-widest", className)}>
      {children}
    </label>
  );
}
