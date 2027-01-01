import { Link } from "react-router-dom"
import Footer from "./Footer"
import Navbar from "./Navbar"

/** sections: [heading, paragraph | [list items], ...] */
export default function LegalPage({ title, updated, intro, sections }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="shell [--shell:48rem] py-16">
        <h1 className="text-4xl font-bold">{title}</h1>
        {updated && <p className="mt-3 text-sm text-muted-foreground">Last updated: {updated}</p>}
        <p className="mt-6 text-muted-foreground">{intro}</p>
        {sections.map(([heading, ...body]) => (
          <section key={heading} className="mt-10 space-y-3">
            <h2 className="text-2xl font-semibold">{heading}</h2>
            {body.map((part) => Array.isArray(part)
              ? <ul key={part[0]} className="list-disc space-y-1.5 pl-6 text-muted-foreground">{part.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p key={part} className="text-muted-foreground">{part}</p>)}
          </section>
        ))}
        <section className="mt-10">
          <h2 className="text-2xl font-semibold">Contact</h2>
          <p className="mt-3 text-muted-foreground">Questions or requests about this page: <Link to="/contact" className="text-primary underline">contact us</Link>.</p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
