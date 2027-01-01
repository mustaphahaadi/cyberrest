import { Link } from "react-router-dom"
import Footer from "../components/Footer"
import Navbar from "../components/Navbar"

const POLICIES = [
  ["Terms of Service", "The agreement between you and CyberRest, including acceptable use, payment and cancellation.", "/terms"],
  ["Privacy Policy", "What we store, who receives it, how long we keep it, and how to download or delete it.", "/privacy-policy"],
  ["Service status", "Whether each part of CyberRest is working right now.", "/status"],
  ["Report a security problem", "Found a weakness in CyberRest? Tell us before you publish it, and do not access other people's data.", "/contact?subject=Security%20report"],
]

export default function PoliciesPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:48rem] py-16">
        <h1 className="text-4xl font-bold">Policies</h1>
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {POLICIES.map(([title, text, to]) => <li key={to} className="py-6"><Link to={to} className="text-xl font-semibold text-primary hover:underline">{title}</Link><p className="mt-2 text-muted-foreground">{text}</p></li>)}
        </ul>
      </main>
      <Footer />
    </div>
  )
}
