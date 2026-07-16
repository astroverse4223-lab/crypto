import { useEffect, useRef } from 'react'
import { createChart, ColorType, CrosshairMode, type IChartApi } from 'lightweight-charts'
import type { CoinChart } from '@shared/types'

function cssVar(name: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v ? `rgb(${v})` : '#888'
}

/**
 * Interactive price chart (candlestick or line) with a volume histogram.
 * Single series → no legend; the surrounding header names the asset.
 */
export function PriceChart({
  chart,
  type,
  height = 380,
  themeKey
}: {
  chart: CoinChart | undefined
  type: 'line' | 'candles'
  height?: number
  themeKey?: string
}): JSX.Element {
  const container = useRef<HTMLDivElement>(null)
  const apiRef = useRef<IChartApi | null>(null)

  useEffect(() => {
    if (!container.current || !chart) return
    const el = container.current
    const text = cssVar('--c-muted')
    const grid = cssVar('--c-border')
    const up = cssVar('--c-up')
    const down = cssVar('--c-down')
    const accent = cssVar('--c-accent')

    const api = createChart(el, {
      height,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: text,
        fontFamily: 'Inter, Segoe UI, system-ui, sans-serif'
      },
      grid: {
        vertLines: { color: 'transparent' },
        horzLines: { color: grid, style: 1 }
      },
      rightPriceScale: { borderColor: grid },
      timeScale: { borderColor: grid, timeVisible: true, secondsVisible: false },
      crosshair: { mode: CrosshairMode.Normal },
      handleScale: true,
      handleScroll: true
    })
    apiRef.current = api

    const volSeries = api.addHistogramSeries({
      priceScaleId: 'vol',
      priceFormat: { type: 'volume' },
      color: grid
    })
    volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
    volSeries.setData(
      (chart.volumes ?? []).map((v, i, arr) => ({
        time: v.time as never,
        value: v.value,
        color: i > 0 && v.value >= arr[i - 1].value ? `${up}33` : `${down}33`
      }))
    )

    if (type === 'candles' && chart.ohlc?.length) {
      const s = api.addCandlestickSeries({
        upColor: up,
        downColor: down,
        borderUpColor: up,
        borderDownColor: down,
        wickUpColor: up,
        wickDownColor: down
      })
      s.setData(chart.ohlc.map((c) => ({ ...c, time: c.time as never })))
    } else {
      const s = api.addAreaSeries({
        lineColor: accent,
        topColor: `${accent}55`,
        bottomColor: `${accent}05`,
        lineWidth: 2
      })
      s.setData((chart.prices ?? []).map((p) => ({ time: p.time as never, value: p.value })))
    }

    api.timeScale().fitContent()

    const ro = new ResizeObserver(() => api.applyOptions({ width: el.clientWidth }))
    ro.observe(el)
    api.applyOptions({ width: el.clientWidth })

    return () => {
      ro.disconnect()
      api.remove()
      apiRef.current = null
    }
  }, [chart, type, height, themeKey])

  return <div ref={container} className="w-full" style={{ height }} />
}
