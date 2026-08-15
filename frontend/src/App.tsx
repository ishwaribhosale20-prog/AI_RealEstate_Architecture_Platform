import { useState } from 'react'
import { generatePlans } from './services/api'
import { FloorPlanForm } from './components/FloorPlanForm'
import { PlanCards } from './components/PlanCards'
import { CompareTable } from './components/CompareTable'

function App() {
  const [layouts, setLayouts] = useState<any[]>([])
  const [selectedCompare, setSelectedCompare] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)

  const handleGenerate = async (formData: any) => {
    try {
      setMessage(null)

      const response = await generatePlans(formData)

      setLayouts(response.layouts)
      setSelectedCompare([])
    } catch (error) {
      console.error('Error generating plans:', error)
      setMessage('Failed to generate floor plans. Please try again.')
    }
  }

  const handleShortlist = async (layoutId: string) => {
    try {
      const response = await fetch('http://localhost:8000/shortlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          layout_id: layoutId,
          user_note: 'Shortlisted by user',
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to shortlist plan')
      }

      setMessage('Plan shortlisted successfully.')
    } catch (error) {
      console.error('Error shortlisting plan:', error)
      setMessage('Failed to shortlist the plan.')
    }
  }

  return (
    <div className="app-container">

      {/* HERO SECTION */}
      <header className="hero-section">
        <div className="hero-content">

          <div className="hero-badge">
            AI ARCHITECTURE
          </div>

          <h1 className="hero-title">
            AI Real Estate Architect Platform
          </h1>

          <p className="hero-subtitle">
            Module 1 — AI Floor Plan Generator
          </p>

        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* FORM SECTION */}
        <section className="section">
          <FloorPlanForm onSubmit={handleGenerate} />
        </section>

        {/* GENERATED PLANS */}
        {layouts.length > 0 && (
          <>
            <section className="section generated-plans-section">

              <PlanCards
                layouts={layouts}
                onCompareChange={setSelectedCompare}
                onShortlist={handleShortlist}
              />

            </section>

            {/* COMPARE SECTION */}
            <section className="section compare-section-wrapper">

              <div className="section-header">
                <h2 className="section-title">
                  Compare Plans
                </h2>

                <p className="section-subtitle">
                  Select plans above to compare their scores,
                  cost and efficiency.
                </p>
              </div>

              <CompareTable
                layouts={layouts}
                selectedCompare={selectedCompare}
              />

            </section>
          </>
        )}

        {/* MESSAGE / TOAST */}
        {message && (
          <div className="toast">
            {message}
          </div>
        )}

      </main>
    </div>
  )
}

export default App