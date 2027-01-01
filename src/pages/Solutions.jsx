import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Shield, EyeOff, Lock, Wifi, CheckSquare, ShieldAlert } from "lucide-react";

const solutions = [
  {
    title: "Protect staff accounts",
    description: "Stolen and reused passwords are a common way in.",
    icon: Lock,
    features: ["Check and generate passwords", "See whether a password has leaked", "Keep authenticator codes in an encrypted vault", "Require two-factor sign-in for your workspace"]
  },
  {
    title: "Stop phishing and bad files",
    description: "Give people somewhere to check before they click or open.",
    icon: ShieldAlert,
    features: ["Check suspicious links and messages", "Look inside files for warning signs", "Short courses with quizzes and certificates"]
  },
  {
    title: "Find known weaknesses",
    description: "Learn what needs fixing, most important first.",
    icon: Shield,
    features: ["Find vulnerable packages in your software", "Check this browser and device", "See vulnerabilities being exploited now", "Guided audit with a to-do list"]
  },
  {
    title: "Set up your network",
    description: "Get the configuration right without learning every option.",
    icon: Wifi,
    features: ["Check a domain's email and DNS security", "Generate a WireGuard VPN setup", "Build and export Linux firewall rules"]
  },
  {
    title: "Keep information private",
    description: "Encryption happens in your browser, before anything is saved.",
    icon: EyeOff,
    features: ["Encrypt text with a passphrase", "Notes only you can open", "Confirm a file has not changed"]
  },
  {
    title: "Show your work",
    description: "Keep track of progress and who did what.",
    icon: CheckSquare,
    features: ["Track GDPR, HIPAA, PCI DSS, ISO 27001 and SOX", "Audit log that shows if it was altered", "Send serious findings to Slack or Discord"]
  }
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5
    }
  }
};

export default function Solutions() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-y border-border bg-sidebar py-24">
        <div className="shell">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
              What you can do with CyberRest
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              Practical help for small teams that do not have a security department.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                to="/signup"
                className="bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary/90 transition-colors"
              >
                Get Started
              </Link>
              <Link
                to="/pricing"
                className="border border-border bg-card px-6 py-3 rounded-lg hover:bg-accent transition-colors"
              >
                View Pricing
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Solutions Grid */}
      <section className="py-24">
        <div className="shell">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {solutions.map((solution) => (
              <motion.div
                key={solution.title}
                variants={itemVariants}
                className="bg-card rounded-lg border border-border p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-primary/10 rounded-lg">
                    <solution.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold">{solution.title}</h3>
                </div>
                <p className="text-muted-foreground mb-6">{solution.description}</p>
                <ul className="space-y-2">
                  {solution.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm">
                      <CheckSquare className="h-4 w-4 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-y border-border bg-sidebar py-24">
        <div className="shell">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
              Start with the free plan
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Every tool is included and you do not need a card.
            </p>
            <Link
              to="/signup"
              className="inline-block bg-primary text-primary-foreground px-8 py-4 rounded-lg hover:bg-primary/90 transition-colors"
            >
              Create a free account
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
      </main>
      <Footer />
    </div>
  );
}
