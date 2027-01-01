import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { Calendar, ArrowRight } from "lucide-react"

const Changelog = () => {
  const releases = [
    {
      version: "January 2027",
      title: "Workspaces, plans and billing",
      description: "CyberRest is ready for teams and companies.",
      changes: [
        { type: "feature", description: "Every company has its own private workspace, and people join by invitation" },
        { type: "feature", description: "Free, Premium and Business plans, with invoices and cancellation on the billing page" },
        { type: "feature", description: "Download your data, or delete your account or workspace, from Settings" },
        { type: "feature", description: "Email confirmation, sign-in alerts and support tickets" },
        { type: "improvement", description: "All 20 tools now run real checks and keep a history" },
        { type: "improvement", description: "Consistent spacing on phones, tablets and large screens" },
        { type: "fix", description: "The menu no longer covers the page on phones" },
      ],
    },
  ]

  const getChangeTypeColor = (type) => {
    switch (type) {
      case "feature":
        return "bg-success/10 text-success"
      case "improvement":
        return "bg-primary/10 text-primary"
      case "fix":
        return "bg-warning/10 text-warning"
      case "breaking":
        return "bg-destructive/10 text-destructive"
      default:
        return "bg-muted text-muted-foreground"
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
    <div className="shell py-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4">Changelog</h1>
        <p className="text-muted-foreground max-w-3xl">
          What changed in CyberRest.
        </p>
      </div>

      <div className="space-y-12">
        {releases.map((release, index) => (
          <div key={index} className="relative">
            {index !== releases.length - 1 && (
              <div className="absolute left-8 top-16 h-full w-px bg-muted" aria-hidden="true"></div>
            )}

            <div className="relative flex items-start space-x-4">
              <div className="relative">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 ring-8 ring-background">
                  <Calendar className="h-8 w-8 text-primary" />
                </div>
              </div>
              <div className="min-w-0 flex-1 py-0">
                <div className="bg-card shadow overflow-hidden sm:rounded-lg">
                  <div className="px-4 py-5 sm:px-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-semibold text-foreground">{release.title}</h2>
                      <div className="ml-2 flex-shrink-0 flex">
                        <p className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-primary/10 text-primary">
                          {release.version}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-muted-foreground">{release.description}</p>
                  </div>
                  <div className="border-t border-border px-4 py-5 sm:px-6">
                    <div className="space-y-4">
                      {release.changes.map((change, changeIndex) => (
                        <div key={changeIndex} className="flex items-start">
                          <div className="flex-shrink-0 mt-0.5">
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="ml-3 flex-1">
                            <div className="flex items-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getChangeTypeColor(change.type)}`}
                              >
                                {change.type}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">{change.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
      </main>
      <Footer />
    </div>
  )
}

export default Changelog
