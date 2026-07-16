import { useMemo } from 'react'

/** Compact single-series trend line. Colored by net direction (status hue). */
export function Sparkline({
  data,
  width = 120,
  height = 36,
  strokeWidth = 1.5
}: {
  data: number[] | null | undefined
  width?: number
  height?: number
  strokeWidth?: number
}): JSX.Element | null {
  const path = useMemo(() => {
    if (!data || data.length < 2) return null
    const min = Math.min(...data)
    const max = Math.max(...data)
    const range = max - min || 1
    const step = width / (data.length - 1)
    const points = data.map((v, i) => {
      const x = i * step
      const y = height - ((v - min) / range) * (height - strokeWidth * 2) - strokeWidth
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    return `M${points.join(' L')}`
  }, [data, width, height, strokeWidth])

  if (!path || !data) return <div style={{ width, height }} />
  const up = data[data.length - 1] >= data[0]
  const color = up ? 'rgb(var(--c-up))' : 'rgb(var(--c-down))'

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <path d={path} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
