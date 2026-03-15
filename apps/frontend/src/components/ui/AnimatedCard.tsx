'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

interface AnimatedCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  hoverEffect?: boolean;
}

export function AnimatedCard({ children, className, onClick, hoverEffect = true }: AnimatedCardProps) {
  return (
    <motion.div
      whileHover={hoverEffect ? { y: -4, boxShadow: '0 8px 32px var(--glow-purple)' } : {}}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      onClick={onClick}
      className={cn(
        'glass-card relative',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </motion.div>
  );
}
