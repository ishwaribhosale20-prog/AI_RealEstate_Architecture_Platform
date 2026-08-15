import { useState } from 'react'
import type React from 'react'

type FloorConfig = {
  bedrooms: number
  bathrooms: number
  parking: string
  kitchen: boolean
  living: boolean
  dining: boolean
  utility: boolean
}

const parkingOptions = ['None', '1 Car', '2 Cars']

const createDefaultFloor = (floorIndex: number): FloorConfig => ({
  bedrooms: floorIndex === 0 ? 2 : 1,
  bathrooms: floorIndex === 0 ? 1 : 1,
  parking: floorIndex === 0 ? '1 Car' : 'None',
  kitchen: floorIndex === 0,
  living: floorIndex === 0,
  dining: floorIndex === 0,
  utility: floorIndex === 0,
})

export function FloorPlanForm({
  onSubmit,
}: {
  onSubmit: (data: any) => void
}) {
  const [plotWidth, setPlotWidth] = useState(40)
  const [plotLength, setPlotLength] = useState(60)
  const [budget, setBudget] = useState(4000000)
  const [frontSetback, setFrontSetback] = useState(5)
  const [rearSetback, setRearSetback] = useState(5)
  const [leftSetback, setLeftSetback] = useState(3)
  const [rightSetback, setRightSetback] = useState(3)
  const [groundFloorHeight, setGroundFloorHeight] = useState(10)
  const [garden, setGarden] = useState(false)

  const [floorCount, setFloorCount] = useState(1)

  const [floors, setFloors] = useState<FloorConfig[]>([
    createDefaultFloor(0),
  ])

  // --------------------------------------------------
  // Change number of floors
  // --------------------------------------------------

  const handleFloorCountChange = (
    count: number,
  ) => {
    setFloorCount(count)

    setFloors((previous) => {
      const updated = [...previous]

      while (updated.length < count) {
        updated.push(createDefaultFloor(updated.length))
      }

      return updated.slice(0, count)
    })
  }

  // --------------------------------------------------
  // Update floor
  // --------------------------------------------------

  const updateFloor = (
    floorIndex: number,
    field: keyof FloorConfig,
    value: any,
  ) => {
    setFloors((previous) =>
      previous.map((floor, index) =>
        index === floorIndex
          ? {
              ...floor,
              [field]: value,
            }
          : floor,
      ),
    )
  }

  // --------------------------------------------------
  // Submit
  // --------------------------------------------------

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()

    const requestData = {
      plot_width: plotWidth,
      plot_length: plotLength,
      budget,
      floors,
      front_setback: frontSetback,
      rear_setback: rearSetback,
      left_setback: leftSetback,
      right_setback: rightSetback,
      ground_floor_height: groundFloorHeight,
      garden,
    }

    console.log('Sending request:', requestData)

    onSubmit(requestData)
  }

  // --------------------------------------------------
  // Floor name
  // --------------------------------------------------

  const getFloorName = (index: number) => {
    if (index === 0) return 'Ground Floor'
    if (index === 1) return 'First Floor'
    if (index === 2) return 'Second Floor'
    if (index === 3) return 'Third Floor'

    return `Floor ${index}`
  }

  return (
    <section className="panel form-panel">

      {/* HEADER */}

      <div className="section-header">
        <div>
          <h2 className="section-title">
            Enter House Requirements
          </h2>

          <p className="section-subtitle">
            Configure your plot, budget and requirements
            floor by floor.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>

        {/* ------------------------------------------ */}
        {/* BASIC PROPERTY DETAILS */}
        {/* ------------------------------------------ */}

        <div className="form-grid">

          {/* Plot Width */}

          <div className="form-group">
            <label className="form-label">
              Plot Width
              <span className="form-hint">
                in feet
              </span>
            </label>

            <div className="input-with-unit">

              <input
                className="form-input"
                type="number"
                min={10}
                value={plotWidth}
                onChange={(e) =>
                  setPlotWidth(Number(e.target.value))
                }
                required
              />

              <span className="input-unit">
                ft
              </span>

            </div>
          </div>

          {/* Plot Length */}

          <div className="form-group">
            <label className="form-label">
              Plot Length
              <span className="form-hint">
                in feet
              </span>
            </label>

            <div className="input-with-unit">

              <input
                className="form-input"
                type="number"
                min={10}
                value={plotLength}
                onChange={(e) =>
                  setPlotLength(Number(e.target.value))
                }
                required
              />

              <span className="input-unit">
                ft
              </span>

            </div>
          </div>

          {/* Budget */}

          <div className="form-group">
            <label className="form-label">
              Budget
              <span className="form-hint">
                maximum budget
              </span>
            </label>

            <div className="input-with-unit">

              <span className="input-prefix">
                ₹
              </span>

              <input
                className="form-input"
                type="number"
                min={100000}
                value={budget}
                onChange={(e) =>
                  setBudget(Number(e.target.value))
                }
                required
              />

            </div>
          </div>

          {/* FLOOR COUNT */}

          <div className="form-group">

            <label className="form-label">
              Number of Floors
              <span className="form-hint">
                select floors
              </span>
            </label>

            <div className="floor-count-selector" role="group" aria-label="Number of Floors">
              {[1, 2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`floor-count-option ${floorCount === count ? 'active' : ''}`}
                  onClick={() => handleFloorCountChange(count)}
                >
                  {count}
                </button>
              ))}
            </div>

            <small className="form-hint selected-floor-text">
              Selected: {floorCount} {floorCount === 1 ? 'Floor' : 'Floors'}
            </small>

          </div>

        </div>

        {/* ------------------------------------------ */}
        {/* SITE SETBACKS + FLOOR HEIGHT */}
        {/* ------------------------------------------ */}

        <div className="section-header">
          <div>
            <h3 className="section-title">Site Setbacks & Staircase</h3>
            <p className="section-subtitle">
              Space left between the plot boundary and building footprint.
            </p>
          </div>
        </div>

        <div className="form-grid">

          {[
            ['Front Setback', frontSetback, setFrontSetback],
            ['Rear Setback', rearSetback, setRearSetback],
            ['Left Setback', leftSetback, setLeftSetback],
            ['Right Setback', rightSetback, setRightSetback],
          ].map(([label, value, setter]) => (
            <div className="form-group" key={label as string}>
              <label className="form-label">
                {label as string}
                <span className="form-hint">open space</span>
              </label>
              <div className="input-with-unit">
                <input
                  className="form-input"
                  type="number"
                  min={0}
                  step={0.5}
                  value={value as number}
                  onChange={(e) => (setter as (value: number) => void)(Number(e.target.value))}
                  required
                />
                <span className="input-unit">ft</span>
              </div>
            </div>
          ))}

          <div className="form-group">
            <label className="form-label">
              Ground Floor Height
              <span className="form-hint">used for stair sizing</span>
            </label>
            <div className="input-with-unit">
              <input
                className="form-input"
                type="number"
                min={7}
                max={20}
                step={0.5}
                value={groundFloorHeight}
                onChange={(e) => setGroundFloorHeight(Number(e.target.value))}
                required
              />
              <span className="input-unit">ft</span>
            </div>
          </div>

        </div>

        {/* ------------------------------------------ */}
        {/* FLOOR CONFIGURATION */}
        {/* ------------------------------------------ */}

        <div className="floor-config-section">

          <div className="section-header">
            <div>

              <h3 className="section-title">
                Floor-wise Requirements
              </h3>

              <p className="section-subtitle">
                Select exactly what you want on each floor.
              </p>

            </div>
          </div>

          {floors.map((floor, floorIndex) => (

            <div
              className="floor-config-card"
              key={floorIndex}
            >

              {/* FLOOR HEADER */}

              <div className="floor-card-header">

                <div>
                  <span className="floor-number">
                    {getFloorName(floorIndex)}
                  </span>

                  <h3>
                    {getFloorName(floorIndex)}
                  </h3>
                </div>

                <span className="floor-badge">
                  {floorIndex === 0
                    ? 'Main Floor'
                    : 'Upper Floor'}
                </span>

              </div>

              {/* ROOM NUMBERS */}

              <div className="form-grid">

                {/* Bedrooms */}

                <div className="form-group">

                  <label className="form-label">
                    Bedrooms
                    <span className="form-hint">
                      this floor
                    </span>
                  </label>

                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    max={8}
                    value={floor.bedrooms}
                    onChange={(e) =>
                      updateFloor(
                        floorIndex,
                        'bedrooms',
                        Number(e.target.value),
                      )
                    }
                  />

                </div>

                {/* Bathrooms */}

                <div className="form-group">

                  <label className="form-label">
                    Bathrooms
                    <span className="form-hint">
                      this floor
                    </span>
                  </label>

                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    max={6}
                    value={floor.bathrooms}
                    onChange={(e) =>
                      updateFloor(
                        floorIndex,
                        'bathrooms',
                        Number(e.target.value),
                      )
                    }
                  />

                </div>

                {/* Parking */}

                <div className="form-group">

                  <label className="form-label">
                    Parking
                    <span className="form-hint">
                      vehicle capacity
                    </span>
                  </label>

                  <select
                    className="form-select"
                    value={floor.parking}
                    disabled={floorIndex !== 0}
                    onChange={(e) =>
                      updateFloor(
                        floorIndex,
                        'parking',
                        e.target.value,
                      )
                    }
                  >

                    {parkingOptions.map((option) => (
                      <option
                        key={option}
                        value={option}
                      >
                        {option}
                      </option>
                    ))}

                  </select>

                  {floorIndex !== 0 && (
                    <small className="form-hint">
                      Parking is available only on Ground Floor.
                    </small>
                  )}

                </div>

              </div>

              {/* ROOM REQUIREMENTS */}

              <div className="form-group">

                <label className="form-label">
                  Room Requirements
                  <span className="form-hint">
                    select spaces for this floor
                  </span>
                </label>

                <div className="toggle-group">

                  {/* Kitchen */}

                  <label
                    className={`toggle-card ${
                      floor.kitchen ? 'active' : ''
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={floor.kitchen}
                      onChange={(e) =>
                        updateFloor(
                          floorIndex,
                          'kitchen',
                          e.target.checked,
                        )
                      }
                    />

                    <span className="toggle-icon">
                      🍳
                    </span>

                    <span className="toggle-content">
                      <strong>
                        Kitchen
                      </strong>

                      <small>
                        Cooking area
                      </small>
                    </span>

                    <span className="toggle-check">
                      ✓
                    </span>

                  </label>

                  {/* Living */}

                  <label
                    className={`toggle-card ${
                      floor.living ? 'active' : ''
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={floor.living}
                      onChange={(e) =>
                        updateFloor(
                          floorIndex,
                          'living',
                          e.target.checked,
                        )
                      }
                    />

                    <span className="toggle-icon">
                      🛋️
                    </span>

                    <span className="toggle-content">
                      <strong>
                        Living Room
                      </strong>

                      <small>
                        Family space
                      </small>
                    </span>

                    <span className="toggle-check">
                      ✓
                    </span>

                  </label>

                  {/* Dining */}

                  <label
                    className={`toggle-card ${
                      floor.dining ? 'active' : ''
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={floor.dining}
                      onChange={(e) =>
                        updateFloor(
                          floorIndex,
                          'dining',
                          e.target.checked,
                        )
                      }
                    />

                    <span className="toggle-icon">
                      🍽️
                    </span>

                    <span className="toggle-content">
                      <strong>
                        Dining Room
                      </strong>

                      <small>
                        Dining space
                      </small>
                    </span>

                    <span className="toggle-check">
                      ✓
                    </span>

                  </label>

                  {/* Utility */}

                  <label
                    className={`toggle-card ${floor.utility ? 'active' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={floor.utility}
                      onChange={(e) =>
                        updateFloor(
                          floorIndex,
                          'utility',
                          e.target.checked,
                        )
                      }
                    />
                    <span className="toggle-icon">🧺</span>
                    <span className="toggle-content">
                      <strong>Utility</strong>
                      <small>Service / washing area near kitchen</small>
                    </span>
                    <span className="toggle-check">✓</span>
                  </label>

                </div>

              </div>

            </div>

          ))}

        </div>

        <div className="form-group">
          <label className="form-label">
            Open Space / Garden
            <span className="form-hint">
              optional site reserve
            </span>
          </label>

          <div className="toggle-group">
            <label className={`toggle-card ${garden ? 'active' : ''}`}>
              <input
                type="checkbox"
                checked={garden}
                onChange={(event) => setGarden(event.target.checked)}
              />
              <span className="toggle-icon">🌿</span>
              <span className="toggle-content">
                <strong>Reserve Garden / Compound</strong>
                <small>Leaves larger open area around the house footprint</small>
              </span>
              <span className="toggle-check">✓</span>
            </label>
          </div>
        </div>

        {/* ------------------------------------------ */}
        {/* GENERATE */}
        {/* ------------------------------------------ */}

        <div className="form-actions">

          <button
            type="submit"
            className="btn btn-primary btn-generate"
          >
            Generate Floor Plans

            <span className="btn-arrow">
              →
            </span>
          </button>

        </div>

      </form>

    </section>
  )
}