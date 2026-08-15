const BASE_URL = 'http://localhost:8000'

export async function generatePlans(formData: any) {
  const response = await fetch(`${BASE_URL}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formData),
  })
  if (!response.ok) {
    throw new Error('Failed to generate plans')
  }
  return response.json()
}
