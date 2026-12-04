import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface EChartsViewProps {
  option: echarts.EChartsCoreOption;
  height?: number | string;
  className?: string;
  ariaLabel: string;
  testId?: string;
}

export function EChartsView({
  option,
  height = 300,
  className = '',
  ariaLabel,
  testId,
}: EChartsViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = instance;

    const observer = new ResizeObserver(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    chart.setOption(
      {
        backgroundColor: 'transparent',
        animation: !prefersReducedMotion,
        animationDuration: prefersReducedMotion ? 0 : 320,
        textStyle: {
          fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif',
          color: '#CBD5E1',
        },
        ...option,
      },
      { notMerge: true, lazyUpdate: true },
    );
  }, [option]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`w-full ${className}`}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    />
  );
}
