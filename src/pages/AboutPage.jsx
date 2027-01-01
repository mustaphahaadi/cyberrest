import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { Link } from "react-router-dom"
import { Container } from '../components/ui/container';
import { Button } from '../components/ui/button';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
      {/* Hero Section */}
      <section className="py-20 bg-primary/5">
        <Container>
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl mb-6">
              About CyberRest
            </h1>
            <p className="text-xl text-muted-foreground">
              Practical security for teams without a security department
            </p>
          </div>
        </Container>
      </section>

      {/* Mission Section */}
      <section className="py-16">
        <Container>
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold mb-6">Our Mission</h2>
              <p className="text-lg text-muted-foreground mb-6">
                CyberRest brings everyday security checks, encryption tools and staff training into one place.
              </p>
              <p className="text-lg text-muted-foreground">
                We want good security habits to be easy to understand and easy to keep, whatever the size of your team.
              </p>
            </div>
            <div className="bg-primary/5 p-8 rounded-lg">
              <h3 className="text-2xl font-semibold mb-4">How we work</h3>
              <ul className="space-y-4">
                <li className="flex items-start">
                  <span className="text-primary mr-2">✓</span>
                  <span>Encryption runs in your browser, so we cannot read your vaults</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary mr-2">✓</span>
                  <span>Every tool is on every plan, including Free</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary mr-2">✓</span>
                  <span>Each tool says what it sends and where</span>
                </li>
                <li className="flex items-start">
                  <span className="text-primary mr-2">✓</span>
                  <span>You can download or delete your data at any time</span>
                </li>
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <Container>
          <div className="bg-primary text-primary-foreground rounded-lg p-8 text-center">
            <h2 className="text-3xl font-bold mb-4">Ready to Get Started?</h2>
            <p className="text-lg mb-6">Create a free account. You do not need a card.</p>
            <Button asChild variant="secondary" size="lg">
              <Link to="/signup">Create a free account</Link>
            </Button>
          </div>
        </Container>
      </section>
      </main>
      <Footer />
    </div>
  );
} 