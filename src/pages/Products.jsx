import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { BarChart, CheckCircle, FileLock, Lock, Search, Shield, Wifi } from "lucide-react"
import { SECURITY_TOOLS } from "../data/tools"

const ABOUT = {
  Identity: [Lock, "Stronger passwords and two-factor codes"],
  Monitoring: [BarChart, "Known breaches and vulnerabilities in active use"],
  "Threat Defense": [Shield, "A second look at suspicious links, messages and files"],
  Network: [Wifi, "Domain setup, VPN and firewall configuration"],
  "Data Protection": [FileLock, "Encryption and file checks that run in your browser"],
  Assessment: [Search, "Find weak spots and get a list of what to fix"],
  Governance: [CheckCircle, "Compliance tracking, alerts and staff training"],
}
const products = Object.entries(ABOUT).map(([title, [icon, description]]) => ({
  title, icon, description, features: SECURITY_TOOLS.filter((t) => t.category === title),
}))

export default function Products() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="pt-16 pb-12">
        <div className="shell">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
              Every tool in CyberRest
            </h1>
            <p className="text-muted-foreground text-lg mb-8">
              All {SECURITY_TOOLS.length} tools are included in every plan, Free as well. Each check runs when you start it.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Products Grid */}
      <section className="py-16">
        <div className="shell">
          <div className="grid md:grid-cols-2 gap-8">
            {products.map((product, index) => (
              <motion.div
                key={product.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="bg-card rounded-xl p-8 shadow-lg hover:shadow-xl transition-shadow"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 shrink-0 bg-primary/10 rounded-lg flex items-center justify-center">
                    <product.icon className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-foreground mb-2">{product.title}</h3>
                    <p className="text-muted-foreground mb-4">{product.description}</p>
                    <ul className="space-y-2">
                      {product.features.map((feature) => (
                        <li key={feature.id} className="flex items-start gap-2 text-muted-foreground">
                          <CheckCircle className="mt-0.5 w-5 h-5 shrink-0 text-primary" />
                          <span><Link to={feature.path} className="font-medium text-foreground hover:text-primary">{feature.title}</Link>: {feature.description}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-primary/5">
        <div className="shell">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h2 className="text-3xl font-bold text-foreground mb-4">
              Try it with your team
            </h2>
            <p className="text-muted-foreground mb-8">
              The Free plan has every tool and needs no card.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/signup" className="px-8 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-colors">
                Create Free Account
              </Link>
              <Link to="/contact?subject=Sales" className="px-8 py-3 bg-secondary text-secondary-foreground rounded-lg font-semibold hover:bg-secondary/90 transition-colors">
                Contact Sales
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  )
} 