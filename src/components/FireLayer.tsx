export function FireLayer() {
  return (
    <div className="fire-layer" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <i key={index} style={{ '--fire-index': index } as React.CSSProperties} />
      ))}
    </div>
  )
}
