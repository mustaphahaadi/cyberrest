import { post } from "../lib/api"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Shield, Mail, Phone, MapPin, CheckCircle } from "lucide-react"
import { TwitterIcon, LinkedInIcon, GitHubIcon } from "./icons/BrandIcons"

const Footer = () => {
  const currentYear = new Date().getFullYear()
  const [email, setEmail] = useState("")
  const [subscribed, setSubscribed] = useState(false)
  const [emailError, setEmailError] = useState("")

  const footerLinks = {
    product: [
      { name: "Features", href: "/features" },
      { name: "Pricing", href: "/pricing" },
      { name: "Security Tools", href: "/dashboard/tools" },
      { name: "API Reference", href: "/api-reference" },
      { name: "Status", href: "/status" },
    ],
    company: [
      { name: "About", href: "/about" },
      { name: "Careers", href: "/careers" },
      { name: "Blog", href: "/blog" },
      { name: "Solutions", href: "/solutions" },
      { name: "Contact", href: "/contact" },
    ],
    resources: [
      { name: "Documentation", href: "/docs" },
      { name: "Knowledge Base", href: "/knowledge-base" },
      { name: "Support", href: "/support" },
      { name: "Developer Portal", href: "/developer" },
      { name: "Changelog", href: "/changelog" },
    ],
    legal: [
      { name: "Privacy Policy", href: "/privacy-policy" },
      { name: "Policies", href: "/policies" },
      { name: "Products", href: "/products" },
      { name: "Resources", href: "/resources" },
    ],
  }

  const socialLinks = [
    { name: "X (Twitter)", href: "https://twitter.com/cyberrest", icon: TwitterIcon },
    { name: "LinkedIn", href: "https://linkedin.com/company/cyberrest", icon: LinkedInIcon },
    { name: "GitHub", href: "https://github.com/mustaphahaadi/cyberrest", icon: GitHubIcon },
  ]

  const handleSubscribe = async (e) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Please enter a valid email address.")
      setSubscribed(false)
      return
    }
    try {
      await post("/contact", { kind: "newsletter", email: trimmed })
      setEmailError("")
      setSubscribed(true)
      setEmail("")
    } catch (err) {
      setSubscribed(false)
      setEmailError(err.message)
    }
  }

  return (
    <footer className="border-t border-border bg-sidebar text-foreground">
      <div className="shell py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-8">
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center space-x-2.5 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/40 bg-primary/15 text-primary">
                <Shield className="h-4.5 w-4.5" />
              </div>
              <span className="font-display text-xl font-bold">CyberRest</span>
            </Link>
            <p className="text-muted-foreground text-sm mb-6 max-w-md leading-relaxed">
              Next-generation cybersecurity platform providing real client-side cryptographic tools,
              threat monitoring, and unified team security administration.
            </p>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4 text-primary" />
                <span>support@cyberrest.com</span>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="h-4 w-4 text-primary" />
                <span>+1 (555) 123-4567</span>
              </div>
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4 text-primary" />
                <span>San Francisco, CA</span>
              </div>
            </div>
          </div>

          {Object.entries(footerLinks).map(([group, links]) => (
            <div key={group}>
              <h3 className="font-display font-semibold text-sm text-foreground mb-4 capitalize">
                {group}
              </h3>
              <ul className="space-y-2">
                {links.map((link) => (
                  <li key={link.name}>
                    <Link
                      to={link.href}
                      className="text-muted-foreground hover:text-foreground transition-colors text-sm"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border mt-12 pt-8">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center space-y-4 lg:space-y-0">
            <div className="max-w-md w-full">
              <h3 className="font-display font-semibold text-sm text-foreground mb-1.5">
                Stay Updated
              </h3>
              <p className="text-muted-foreground text-sm mb-3">
                Get security advisories and platform release notes delivered to your inbox.
              </p>
              <form onSubmit={handleSubscribe} className="flex space-x-2" noValidate>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (emailError) setEmailError("")
                  }}
                  placeholder="Enter your email"
                  aria-label="Email address for newsletter"
                  className="flex-1 px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-full hover:bg-primary/90 transition-colors"
                >
                  Subscribe
                </button>
              </form>
              {emailError && <p className="mt-2 text-xs text-destructive">{emailError}</p>}
              {subscribed && (
                <p className="mt-2 text-xs text-success flex items-center gap-1">
                  <CheckCircle className="h-3.5 w-3.5" />
                  Thanks! You've been added to our demo mailing list.
                </p>
              )}
            </div>

            <div className="flex space-x-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors"
                  aria-label={social.name}
                >
                  <social.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-border mt-8 pt-6 flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          <div className="text-muted-foreground text-xs">
            © {currentYear} CyberRest. All rights reserved.
          </div>
          <div className="flex items-center space-x-6 text-xs text-muted-foreground">
            <div className="flex items-center space-x-1.5">
              <Shield className="h-3.5 w-3.5 text-success" />
              <span>Zero-Knowledge Local Crypto</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Shield className="h-3.5 w-3.5 text-primary" />
              <span>RBAC Ready</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
