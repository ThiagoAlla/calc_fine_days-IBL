import React, { useLayoutEffect, useEffect, useRef, useState, useCallback } from 'react';
import { type LucideIcon } from 'lucide-react';
import { AppTab } from '../types';

export interface NavItemConfig {
  id: AppTab;
  label: string;
  shortLabel: string;
  Icon: LucideIcon;
}

interface LiquidNavCapsuleProps {
  items: NavItemConfig[];
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  historyCount: number;
  variant: 'desktop' | 'mobile';
  className?: string;
}

interface PillMetrics {
  x: number;
  width: number;
  ready: boolean;
  animated: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const LiquidNavCapsule: React.FC<LiquidNavCapsuleProps> = ({
  items,
  activeTab,
  onSelectTab,
  historyCount,
  variant,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Partial<Record<AppTab, HTMLButtonElement | null>>>({});
  const bodyRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);
  const wakeRef = useRef<HTMLDivElement>(null);

  const prevMetricsRef = useRef<{ tab: AppTab; x: number; width: number } | null>(null);
  const activeAnimationsRef = useRef<Animation[]>([]);

  const [pill, setPill] = useState<PillMetrics>({
    x: 0,
    width: 0,
    ready: false,
    animated: false,
  });

  const triggerWaterFlow = useCallback(
    (fromX: number, fromWidth: number, toX: number, toWidth: number) => {
      if (prefersReducedMotion()) return;
      if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') {
        return;
      }

      // Cancel in-flight animations so rapid tab clicks retarget seamlessly
      for (const anim of activeAnimationsRef.current) {
        anim.cancel();
      }
      activeAnimationsRef.current = [];

      const fromCenter = fromX + fromWidth / 2;
      const toCenter = toX + toWidth / 2;
      const deltaX = toCenter - fromCenter;
      const distance = Math.abs(deltaX);
      if (distance < 4) return;

      const goingRight = deltaX >= 0;
      const intensity = Math.min(1, Math.max(0.35, distance / 240));
      const stretchX = 1 + 0.18 * intensity;
      const squashY = 1 - 0.11 * intensity;

      // 1. Droplet squash & stretch along direction of motion
      if (bodyRef.current) {
        const bodyAnim = bodyRef.current.animate(
          [
            { transform: 'scaleX(1) scaleY(1)' },
            {
              transform: `scaleX(${stretchX.toFixed(3)}) scaleY(${squashY.toFixed(3)})`,
              offset: 0.28,
            },
            { transform: 'scaleX(0.955) scaleY(1.055)', offset: 0.66 },
            { transform: 'scaleX(1.018) scaleY(0.988)', offset: 0.84 },
            { transform: 'scaleX(1) scaleY(1)' },
          ],
          {
            duration: 540,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        );
        activeAnimationsRef.current.push(bodyAnim);
      }

      // 2. Specular water-surface highlight sweep in travel direction
      if (sheenRef.current) {
        const startX = goingRight ? '-115%' : '115%';
        const midX = goingRight ? '-12%' : '12%';
        const endX = goingRight ? '115%' : '-115%';
        const skew = goingRight ? '-14deg' : '14deg';

        const sheenAnim = sheenRef.current.animate(
          [
            { transform: `translateX(${startX}) skewX(${skew})`, opacity: 0 },
            { transform: `translateX(${midX}) skewX(${skew})`, opacity: 0.95, offset: 0.36 },
            { transform: `translateX(${endX}) skewX(${skew})`, opacity: 0 },
          ],
          {
            duration: 500,
            easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)',
          }
        );
        activeAnimationsRef.current.push(sheenAnim);
      }

      // 3. Soft arrival water ripple blooming as droplet lands on destination tab
      if (rippleRef.current) {
        const rippleAnim = rippleRef.current.animate(
          [
            { transform: 'scale(0.55)', opacity: 0, offset: 0 },
            { transform: 'scale(0.76)', opacity: 0.68, offset: 0.38 },
            { transform: 'scale(1.18)', opacity: 0, offset: 1 },
          ],
          {
            duration: 580,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          }
        );
        activeAnimationsRef.current.push(rippleAnim);
      }

      // 4. Translucent trailing liquid wake pulling from old tab into new tab
      if (wakeRef.current) {
        const bridgeLeft = Math.min(fromX, toX) + 8;
        const bridgeRight = Math.max(fromX + fromWidth, toX + toWidth) - 8;
        const bridgeWidth = Math.max(24, bridgeRight - bridgeLeft);

        wakeRef.current.style.left = `${bridgeLeft}px`;
        wakeRef.current.style.width = `${bridgeWidth}px`;
        wakeRef.current.style.transformOrigin = goingRight ? 'right center' : 'left center';

        const wakeAnim = wakeRef.current.animate(
          [
            { transform: 'scaleX(0.95) scaleY(0.86)', opacity: 0.15, offset: 0 },
            { transform: 'scaleX(1) scaleY(0.92)', opacity: 0.68, offset: 0.22 },
            { transform: 'scaleX(0.14) scaleY(0.55)', opacity: 0, offset: 1 },
          ],
          {
            duration: 360,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        );
        activeAnimationsRef.current.push(wakeAnim);
      }
    },
    []
  );

  const measureAndSync = useCallback(
    (allowWaterFlow: boolean) => {
      const btn = buttonRefs.current[activeTab];
      if (!btn || btn.offsetWidth === 0) {
        prevMetricsRef.current = null;
        setPill((prev) => (prev.ready ? { ...prev, ready: false, animated: false } : prev));
        return;
      }

      const nextX = btn.offsetLeft;
      const nextWidth = btn.offsetWidth;
      const prev = prevMetricsRef.current;

      if (!prev) {
        prevMetricsRef.current = { tab: activeTab, x: nextX, width: nextWidth };
        setPill({ x: nextX, width: nextWidth, ready: true, animated: false });
        requestAnimationFrame(() => {
          setPill((curr) => (curr.ready ? { ...curr, animated: true } : curr));
        });
        return;
      }

      const tabChanged = prev.tab !== activeTab;
      if (tabChanged && allowWaterFlow) {
        triggerWaterFlow(prev.x, prev.width, nextX, nextWidth);
      }

      prevMetricsRef.current = { tab: activeTab, x: nextX, width: nextWidth };
      setPill({
        x: nextX,
        width: nextWidth,
        ready: true,
        animated: true,
      });
    },
    [activeTab, triggerWaterFlow]
  );

  const measureRef = useRef(measureAndSync);
  measureRef.current = measureAndSync;

  useLayoutEffect(() => {
    measureAndSync(true);
  }, [measureAndSync, historyCount]);

  // Observe container resize once (never tear down or cancel water animations on tab change)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleResize = () => measureRef.current(false);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(container);
    }
    window.addEventListener('resize', handleResize);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Cancel any in-flight WAAPI animations only on component unmount
  useEffect(() => {
    return () => {
      for (const anim of activeAnimationsRef.current) {
        anim.cancel();
      }
      activeAnimationsRef.current = [];
    };
  }, []);

  const isDesktop = variant === 'desktop';

  return (
    <div
      ref={containerRef}
      className={`liquid-dock relative inline-flex items-center p-1.5 rounded-full ${
        isDesktop ? 'gap-1' : 'gap-1 sm:gap-1.5 max-w-full'
      } ${className}`}
    >
      {/* Translucent water stream wake trailing from previous tab */}
      <div ref={wakeRef} aria-hidden="true" className="liquid-water-wake" />

      {/* Sliding Liquid Glass Water Droplet Indicator */}
      <div
        aria-hidden="true"
        data-animated={pill.animated ? 'true' : 'false'}
        className="liquid-water-indicator"
        style={{
          transform: `translate3d(${pill.x}px, 0, 0)`,
          width: `${pill.width}px`,
          opacity: pill.ready ? 1 : 0,
        }}
      >
        <div ref={bodyRef} className="liquid-water-body">
          <div ref={sheenRef} className="liquid-water-sheen" />
          <div ref={rippleRef} className="liquid-water-ripple" />
        </div>
      </div>

      {items.map(({ id, label, shortLabel, Icon }) => {
        const isActive = activeTab === id;
        const badgeCount = id === 'history' && historyCount > 0 ? historyCount : null;
        const fallbackActiveClass = isActive && !pill.ready ? 'liquid-dock-pill-active' : '';

        if (isDesktop) {
          return (
            <button
              key={id}
              ref={(el) => {
                buttonRefs.current[id] = el;
              }}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 px-3 lg:px-4 py-2 rounded-full text-xs font-semibold transition-colors duration-200 whitespace-nowrap flex items-center gap-1.5 lg:gap-2 select-none ${
                isActive
                  ? `text-white ${fallbackActiveClass}`
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
              }`}
            >
              <Icon aria-hidden="true" className="w-4 h-4 shrink-0" strokeWidth={1.85} />
              <span>{label}</span>
              {badgeCount !== null && (
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-full font-mono tabular-nums-strict transition-colors duration-200 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-900/10 dark:bg-white/12 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        }

        return (
          <button
            key={id}
            ref={(el) => {
              buttonRefs.current[id] = el;
            }}
            type="button"
            onClick={() => onSelectTab(id)}
            aria-label={label}
            aria-current={isActive ? 'page' : undefined}
            className={`relative z-10 flex items-center justify-center rounded-full min-h-[44px] sm:min-h-[48px] transition-colors duration-200 select-none ${
              isActive
                ? `text-white px-3.5 sm:px-5 gap-2 ${fallbackActiveClass}`
                : 'w-11 sm:w-12 text-slate-600 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <span className="relative flex items-center justify-center">
              <Icon
                aria-hidden="true"
                className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0"
                strokeWidth={1.85}
              />
              {!isActive && badgeCount !== null && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-ibl-600 text-white text-[10px] font-bold font-mono flex items-center justify-center leading-none"
                >
                  {badgeCount > 99 ? '99+' : badgeCount}
                </span>
              )}
            </span>
            {isActive && (
              <span className="text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap flex items-center gap-1.5">
                <span>{shortLabel}</span>
                {badgeCount !== null && (
                  <span className="text-[11px] font-mono tabular-nums-strict px-1.5 py-0.2 rounded-full bg-white/20 text-white">
                    {badgeCount}
                  </span>
                )}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
