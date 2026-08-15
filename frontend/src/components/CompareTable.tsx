export function CompareTable({ layouts, selectedCompare }: any) {
  const compared = layouts.filter((layout: any) => selectedCompare.includes(layout.layout_id))

  const computeMetric = (layout: any) => {
    const rooms = layout.rooms || []
    const floors = new Set(rooms.map((room: any) => room.floor ?? 0))

    return {
      floorCount: floors.size,
      bedrooms: rooms.filter((room: any) => String(room.name).toLowerCase().startsWith('bedroom')).length,
      bathrooms: rooms.filter((room: any) => String(room.name).toLowerCase().startsWith('bathroom')).length,
      parking: rooms.some((room: any) => String(room.name).toLowerCase() === 'parking') ? 'Yes' : 'No',
    }
  }

  if (compared.length < 2) {
    return (
      <section className="panel compare-panel">
        <h2>Compare Plans</h2>
        <p>Select at least two plans to compare.</p>
      </section>
    )
  }

  return (
    <section className="panel compare-panel">
      <h2>Compare Plans</h2>
      <div className="compare-grid">
        <table>
          <thead>
            <tr>
              <th>Feature</th>
              {compared.map((layout: any) => (
                <th key={layout.layout_id}>{layout.title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Overall Score</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{layout.overall_score}</td>
              ))}
            </tr>
            <tr>
              <td>Built-up Area</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{layout.built_up_area}</td>
              ))}
            </tr>
            <tr>
              <td>Estimated Cost</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>₹{layout.estimated_cost.toLocaleString()}</td>
              ))}
            </tr>
            <tr>
              <td>Space Efficiency</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{layout.space_efficiency}%</td>
              ))}
            </tr>
            <tr>
              <td>Number of Floors</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{computeMetric(layout).floorCount}</td>
              ))}
            </tr>
            <tr>
              <td>Bedrooms</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{computeMetric(layout).bedrooms}</td>
              ))}
            </tr>
            <tr>
              <td>Bathrooms</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{computeMetric(layout).bathrooms}</td>
              ))}
            </tr>
            <tr>
              <td>Parking</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{computeMetric(layout).parking}</td>
              ))}
            </tr>
            <tr>
              <td>Room Count</td>
              {compared.map((layout: any) => (
                <td key={layout.layout_id}>{layout.rooms.length}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
