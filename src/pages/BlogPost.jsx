import { useParams, Link } from "react-router-dom"
import { motion } from "framer-motion"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { Calendar, User, Tag, ArrowLeft, Shield } from "lucide-react"

const BLOG_POSTS = {
  "cybersecurity-best-practices": {
    title: "10 Cybersecurity Best Practices Everyone Should Follow",
    date: "2026-01-15",
    author: "Alex Johnson",
    authorTitle: "Senior Security Analyst at CyberRest",
    category: "Guides",
    readTime: 5,
    sections: [
      {
        heading: "Why Cybersecurity Hygiene Matters",
        body: "Most security incidents begin with preventable basics: reused passwords, unpatched systems, or a single convincing phishing link. Establishing consistent habits cuts risk dramatically for both individuals and teams.",
      },
      {
        heading: "Use Strong, Unique Passwords",
        body: "Generate a unique password of at least 14 characters for every account and store it in a password manager. Reusing credentials lets a single breach cascade across your email, banking, and work accounts.",
      },
      {
        heading: "Enable Multi-Factor Authentication Everywhere",
        body: "Protect critical accounts with phishing-resistant MFA such as security keys or authenticator apps rather than SMS codes whenever supported.",
      },
      {
        heading: "Keep Software and Devices Updated",
        body: "Turn on automatic updates for operating systems, browsers, and mobile apps so known vulnerabilities are patched before attackers can exploit them.",
      },
      {
        heading: "Verify Links and File Integrity",
        body: "Pause before clicking urgent links or entering credentials from messages. When downloading installers or sensitive archives, verify their SHA-256 checksum against the publisher's value.",
      },
    ],
  },
  "password-security": {
    title: "The Ultimate Guide to Password Security",
    date: "2026-02-02",
    author: "Alex Johnson",
    authorTitle: "Senior Security Analyst at CyberRest",
    category: "Identity",
    readTime: 6,
    sections: [
      {
        heading: "Length Beats Complexity",
        body: "Entropy grows exponentially with length. A 16-character random password or a 5-word passphrase resists offline brute-force attacks far better than a short string with predictable symbol substitutions.",
      },
      {
        heading: "Use Cryptographically Secure Randomness",
        body: "Always generate passwords with a CSPRNG such as the browser's crypto.getRandomValues API rather than human guesswork or Math.random().",
      },
      {
        heading: "Monitor for Exposed Credentials",
        body: "Pair unique passwords with periodic breach monitoring so compromised accounts are rotated immediately.",
      },
    ],
  },
  "phishing-prevention": {
    title: "How to Identify and Prevent Phishing Attacks",
    date: "2026-02-20",
    author: "Alex Johnson",
    authorTitle: "Senior Security Analyst at CyberRest",
    category: "Threat Defense",
    readTime: 4,
    sections: [
      {
        heading: "Spot Urgency and Lookalike Domains",
        body: "Attackers rely on time pressure and subtle domain typos to bypass careful inspection. Check the exact sender address and destination URL before entering credentials.",
      },
      {
        heading: "Confirm Sensitive Requests Out of Band",
        body: "If a message requests a password reset, wire transfer, or MFA code, confirm through an independent channel you already trust.",
      },
      {
        heading: "Layer Technical Controls",
        body: "Combine user awareness with strong spam filtering, DMARC/DKIM/SPF enforcement, and hardware-backed MFA so a single click does not grant account access.",
      },
    ],
  },
}

export default function BlogPost() {
  const { id } = useParams()
  const blogPost = BLOG_POSTS[id]

  if (!blogPost) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="py-32 text-center container px-4 mx-auto">
          <h1 className="text-3xl font-bold mb-4">Article Not Found</h1>
          <p className="text-muted-foreground mb-8">
            The article you're looking for doesn't exist or has been moved.
          </p>
          <Link to="/blog" className="inline-flex items-center gap-2 text-primary hover:text-primary/80">
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-24">
        <motion.article
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto"
        >
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>

          <header className="mb-8">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">{blogPost.title}</h1>
            <div className="flex flex-wrap gap-4 text-muted-foreground text-sm">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>{blogPost.date}</span>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span>By {blogPost.author}</span>
              </div>
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                <span>{blogPost.category}</span>
              </div>
              <span>{blogPost.readTime} min read</span>
            </div>
          </header>

          <div className="space-y-8 text-base leading-7 text-foreground/90">
            {blogPost.sections.map((section) => (
              <section key={section.heading} className="space-y-3">
                <h2 className="text-2xl font-semibold text-foreground">{section.heading}</h2>
                <p className="text-muted-foreground">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-12 p-6 bg-card rounded-lg border border-border">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Shield className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">{blogPost.author}</h3>
                <p className="text-sm text-muted-foreground">{blogPost.authorTitle}</p>
              </div>
            </div>
          </div>
        </motion.article>
      </main>
      <Footer />
    </div>
  )
}
