import { useMemo, useState } from 'react'
import { FloorPlanPreview } from './FloorPlanPreview'
import type React from 'react'

const FLOOR_NAMES: Record<number, string> = {
  0: 'Ground Floor',
  1: 'First Floor',
  2: 'Second Floor',
  3: 'Third Floor',
}

type PlanRoom = {
  name: string
  x: number
  y: number
  width: number
  height: number
  floor?: number
  area?: number
  door?: 'top' | 'bottom' | 'left' | 'right'
  windows?: Array<'top' | 'bottom' | 'left' | 'right'>
  attached_to?: string | null
  access?: string
  is_entry?: boolean
}

type PlanLayout = {
  layout_id: string
  title: string
  description: string
  rooms: PlanRoom[]
  built_up_area: number
  estimated_cost: number
  space_efficiency: number
  overall_score: number
  plot_width?: number
  plot_length?: number
  front_setback?: number
  rear_setback?: number
  left_setback?: number
  right_setback?: number
  ground_floor_height?: number
}

type PlanCardsProps = {
  layouts: PlanLayout[]
  onCompareChange: (value: ((current: string[]) => string[]) | string[]) => void
  onShortlist: (layoutId: string) => void
}

export function PlanCards({
  layouts,
  onCompareChange,
  onShortlist,
}: PlanCardsProps) {
  const [activeLayoutId, setActiveLayoutId] = useState<string | null>(null)
  const [activeFloor, setActiveFloor] = useState(0)

  const activeLayout = useMemo(
    () => layouts.find((layout) => layout.layout_id === activeLayoutId) || null,
    [activeLayoutId, layouts],
  )

  const activeLayoutFloors = useMemo<number[]>(() => {
    if (!activeLayout) return []
    const floors = Array.from(new Set((activeLayout.rooms || []).map((room) => room.floor ?? 0))) as number[]
    return floors.sort((a, b) => a - b)
  }, [activeLayout])

  const activeFloorRooms = useMemo<PlanRoom[]>(() => {
    if (!activeLayout) return []
    return (activeLayout.rooms || []).filter((room) => (room.floor ?? 0) === activeFloor)
  }, [activeLayout, activeFloor])

  const activePlotWidth = useMemo(
    () =>
      activeLayout?.plot_width ||
      activeFloorRooms.reduce((max: number, room: any) => Math.max(max, room.x + room.width), 0) || 40,
    [activeFloorRooms, activeLayout],
  )

  const activePlotLength = useMemo(
    () =>
      activeLayout?.plot_length ||
      activeFloorRooms.reduce((max: number, room: any) => Math.max(max, room.y + room.height), 0) || 60,
    [activeFloorRooms, activeLayout],
  )

  const handleCheckbox = (
    event: React.ChangeEvent<HTMLInputElement>,
    layoutId: string,
  ) => {
    const { checked } = event.target

    onCompareChange((current: string[]) => {
      if (checked) {
        return [...current, layoutId].slice(-3)
      }

      return current.filter((id) => id !== layoutId)
    })
  }

  return (
    <div className="plans-container">

      {/* HEADER */}
      <div className="plans-heading">
        <div>
          <h2 className="plans-section-title">
            Generated Floor Plans
          </h2>

          <p className="section-subtitle">
            AI-generated layouts based on your requirements
          </p>
        </div>

        <div className="plans-count">
          {layouts.length} Options
        </div>
      </div>

      {/* PLANS */}
      <div className="plans-grid">

        {layouts.map((layout, index: number) => {

          /*
           * Group rooms floor-wise
           *
           * floor 0 = Ground Floor
           * floor 1 = First Floor
           * floor 2 = Second Floor
           * floor 3 = Third Floor
           */

          const floors = Array.from(
            new Set(
              (layout.rooms || []).map(
                (room) => room.floor ?? 0,
              ),
            ),
          ) as number[]

          floors.sort((a, b) => a - b)

          return (
            <article
              key={layout.layout_id}
              className="plan-card"
            >

              {/* PLAN HEADER */}
              <div className="plan-card-header">

                <div className="plan-number">
                  PLAN {String.fromCharCode(65 + index)}
                </div>

                <h3 className="plan-card-title">
                  {layout.title}
                </h3>

                <p className="plan-card-description">
                  {layout.description}
                </p>

              </div>

              {/* ============================= */}
              {/* FLOOR-WISE PLANS */}
              {/* ============================= */}

              <div className="floor-wise-container">

                {floors.map((floorNumber) => {

                  const floorRooms =
                    layout.rooms.filter(
                      (room) =>
                        (room.floor ?? 0) === floorNumber,
                    )

                  if (floorRooms.length === 0) {
                    return null
                  }

                  /*
                   * Calculate dimensions only
                   * from this floor's rooms
                   */

                  const plotWidth =
                    layout.plot_width ||
                    floorRooms.reduce(
                      (max: number, room) =>
                        Math.max(
                          max,
                          room.x + room.width,
                        ),
                      0,
                    ) || 40

                  const plotLength =
                    layout.plot_length ||
                    floorRooms.reduce(
                      (max: number, room) =>
                        Math.max(
                          max,
                          room.y + room.height,
                        ),
                      0,
                    ) || 60

                  return (
                    <div
                      key={floorNumber}
                      className="floor-section"
                    >

                      {/* FLOOR HEADER */}

                      <div className="floor-header">

                        <div className="floor-title-wrapper">

                          <span className="floor-icon">
                            {floorNumber === 0
                              ? '🏠'
                              : '🏢'}
                          </span>

                          <div>
                            <h4 className="floor-title">
                              {FLOOR_NAMES[floorNumber] ||
                                `Floor ${floorNumber}`}
                            </h4>

                            <p className="floor-subtitle">
                              {floorRooms.length} rooms
                            </p>
                          </div>

                        </div>

                        <span className="floor-number-badge">
                          {floorNumber === 0
                            ? 'G'
                            : floorNumber}
                        </span>

                      </div>

                      {/* FLOOR PLAN PREVIEW */}

                      <div className="plan-preview">

                        <FloorPlanPreview
                          rooms={floorRooms}
                          plotWidth={plotWidth}
                          plotLength={plotLength}
                        />

                      </div>

                      {/* ROOM LIST */}

                      <div className="floor-room-list">

                        {floorRooms.map(
                          (
                            room,
                            roomIndex: number,
                          ) => (
                            <div
                              key={`${room.name}-${roomIndex}`}
                              className="floor-room-item"
                            >

                              <span className="room-dot" />

                              <span className="room-name">
                                {room.name}
                              </span>

                              <span className="room-size">
                                {room.width} ×{' '}
                                {room.height} ft
                              </span>

                            </div>
                          ),
                        )}

                      </div>

                    </div>
                  )
                })}

              </div>

              {/* ============================= */}
              {/* METRICS */}
              {/* ============================= */}

              <div className="plan-metrics">

                <div className="plan-metric">
                  <div className="plan-metric-label">
                    Overall Score
                  </div>

                  <div className="plan-metric-value">
                    ⭐ {layout.overall_score}/100
                  </div>
                </div>

                <div className="plan-metric">
                  <div className="plan-metric-label">
                    Built-up Area
                  </div>

                  <div className="plan-metric-value">
                    {layout.built_up_area} sq.ft.
                  </div>
                </div>

                <div className="plan-metric">
                  <div className="plan-metric-label">
                    Estimated Cost
                  </div>

                  <div className="plan-metric-value">
                    ₹
                    {Number(
                      layout.estimated_cost,
                    ).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="plan-metric">
                  <div className="plan-metric-label">
                    Efficiency
                  </div>

                  <div className="plan-metric-value">
                    {layout.space_efficiency}%
                  </div>
                </div>

                <div className="plan-metric">
                  <div className="plan-metric-label">
                    Total Rooms
                  </div>

                  <div className="plan-metric-value">
                    {layout.rooms?.length || 0}
                  </div>
                </div>

              </div>

              {/* ============================= */}
              {/* ACTIONS */}
              {/* ============================= */}

              <div className="plan-card-footer">

                <button
                  type="button"
                  onClick={() => {
                    setActiveLayoutId(layout.layout_id)
                    const minFloor = Math.min(...floors)
                    setActiveFloor(Number.isFinite(minFloor) ? minFloor : 0)
                  }}
                  className="view-button"
                >
                  View Plan
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onShortlist(
                      layout.layout_id,
                    )
                  }
                  className="shortlist-button"
                >
                  ♡ Shortlist
                </button>

                <label className="compare-button">

                  <input
                    type="checkbox"
                    onChange={(event) =>
                      handleCheckbox(
                        event,
                        layout.layout_id,
                      )
                    }
                  />

                  <span>
                    Compare
                  </span>

                </label>

              </div>

            </article>
          )
        })}

      </div>

      {activeLayout && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">{activeLayout.title}</h2>
              <button type="button" className="modal-close" onClick={() => setActiveLayoutId(null)}>
                ×
              </button>
            </div>

            <div className="modal-body">
              <div className="modal-section">
                <h3 className="modal-section-title">Building Plan</h3>
                <div className="floor-switcher" role="tablist" aria-label="Floor selector">
                  {activeLayoutFloors.map((floorNumber: number) => (
                    <button
                      key={floorNumber}
                      type="button"
                      role="tab"
                      aria-selected={activeFloor === floorNumber}
                      className={`floor-tab ${activeFloor === floorNumber ? 'active' : ''}`}
                      onClick={() => setActiveFloor(floorNumber)}
                    >
                      {FLOOR_NAMES[floorNumber] || `Floor ${floorNumber}`}
                    </button>
                  ))}
                </div>

                <div className="floor-meta-header">
                  <strong>{FLOOR_NAMES[activeFloor] || `Floor ${activeFloor}`}</strong>
                  <span>{activeFloorRooms.length} rooms</span>
                </div>

                <FloorPlanPreview
                  rooms={activeFloorRooms}
                  plotWidth={activePlotWidth}
                  plotLength={activePlotLength}
                  frontSetback={activeLayout?.front_setback}
                  rearSetback={activeLayout?.rear_setback}
                  leftSetback={activeLayout?.left_setback}
                  rightSetback={activeLayout?.right_setback}
                  groundFloorHeight={activeLayout?.ground_floor_height}
                />
              </div>

              <div className="modal-section">
                <h3 className="modal-section-title">Plan Summary</h3>
                <div className="plan-metrics">
                  <div className="plan-metric">
                    <div className="plan-metric-label">Built-up Area</div>
                    <div className="plan-metric-value">{activeLayout.built_up_area} sq.ft.</div>
                  </div>
                  <div className="plan-metric">
                    <div className="plan-metric-label">Estimated Cost</div>
                    <div className="plan-metric-value">
                      ₹{Number(activeLayout.estimated_cost).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="plan-metric">
                    <div className="plan-metric-label">Space Efficiency</div>
                    <div className="plan-metric-value">{activeLayout.space_efficiency}%</div>
                  </div>
                  <div className="plan-metric">
                    <div className="plan-metric-label">Overall Score</div>
                    <div className="plan-metric-value">{activeLayout.overall_score}/100</div>
                  </div>
                </div>
              </div>

              <div className="modal-section">
                <h3 className="modal-section-title">Room Schedule</h3>
                <div className="floor-room-list">
                  {activeFloorRooms.map((room, roomIndex: number) => (
                    <div key={`${room.name}-${roomIndex}`} className="floor-room-item">
                      <span className="room-dot" />
                      <span className="room-name">{room.name}</span>
                      <span className="room-size">
                        {room.width} × {room.height} ft
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => onShortlist(activeLayout.layout_id)}
                className="shortlist-button"
              >
                Shortlist Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}