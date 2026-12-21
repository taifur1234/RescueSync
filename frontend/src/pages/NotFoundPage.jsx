import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-screen pt-24 place-content-center gap-6 text-center text-2xl font-bold">
      <h1>Page not found</h1>
      <Link to="/" className="text-rust underline hover:text-ink">Return to RescueSync</Link>
    </div>
  )
}
