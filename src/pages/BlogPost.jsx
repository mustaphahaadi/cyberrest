import { useParams, Link } from "react-router-dom"
import { motion } from "framer-motion"
import Navbar from "../components/Navbar"
import { BLOG_POSTS } from "../data/posts"
import Footer from "../components/Footer"
import { Calendar, User, Tag, ArrowLeft, Shield } from "lucide-react"

export default function BlogPost() {
  const { id } = useParams()
  const blogPost = BLOG_POSTS[id]

  if (!blogPost) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="shell py-32 text-center">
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
      <main className="shell py-16">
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
