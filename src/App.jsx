import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";
import DashboardLayout from "./layouts/DashboardLayout";
import ErrorBoundary from "./components/ErrorBoundary";

// Public pages
import HomePage from "./pages/HomePage";
const Products = lazy(() => import("./pages/Products"));
const Solutions = lazy(() => import("./pages/Solutions"));
const Resources = lazy(() => import("./pages/Resources"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const SupportPage = lazy(() => import("./pages/SupportPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const Blog = lazy(() => import("./pages/Blog"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const FeaturesPage = lazy(() => import("./pages/FeaturesPage"));
const CareersPage = lazy(() => import("./pages/CareersPage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const PoliciesPage = lazy(() => import("./pages/PoliciesPage"));
const DocsPage = lazy(() => import("./pages/DocsPage"));
const ApiReference = lazy(() => import("./pages/ApiReference"));
const DeveloperPortal = lazy(() => import("./pages/DeveloperPortal"));
const StatusPage = lazy(() => import("./pages/StatusPage"));
const Changelog = lazy(() => import("./pages/Changelog"));

// Dashboard pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminPanel = lazy(() => import("./pages/dashboard/AdminPanel"));
const Analytics = lazy(() => import("./pages/dashboard/Analytics"));
const Settings = lazy(() => import("./pages/dashboard/Settings"));
const Subscription = lazy(() => import("./pages/dashboard/Subscription"));
const Support = lazy(() => import("./pages/dashboard/Support"));
const TeamManagement = lazy(() => import("./pages/dashboard/TeamManagement"));
const Usage = lazy(() => import("./pages/dashboard/Usage"));

// Tool imports
const ToolsPage = lazy(() => import("./pages/tools/ToolsPage"));
const PasswordAnalyzer = lazy(() => import("./pages/tools/PasswordAnalyzer"));
const PasswordGenerator = lazy(() => import("./pages/tools/PasswordGenerator"));
const DataBreachScanner = lazy(() => import("./pages/tools/DataBreachScanner"));
const PhishingDetector = lazy(() => import("./pages/tools/PhishingDetector"));
const NetworkScanner = lazy(() => import("./pages/tools/NetworkScanner"));
const EncryptionTool = lazy(() => import("./pages/tools/EncryptionTool"));
const FileIntegrityChecker = lazy(() => import("./pages/tools/FileIntegrityChecker"));
const VulnerabilityAssessment = lazy(() => import("./pages/tools/VulnerabilityAssessment"));
const SecurityNews = lazy(() => import("./pages/tools/SecurityNews"));
const TwoFactorManager = lazy(() => import("./pages/tools/TwoFactorManager"));
const SecureNotes = lazy(() => import("./pages/tools/SecureNotes"));
const VpnManager = lazy(() => import("./pages/tools/VpnManager"));
const FirewallTool = lazy(() => import("./pages/tools/FirewallTool"));
const MalwareScanner = lazy(() => import("./pages/tools/MalwareScanner"));
const SecurityAudit = lazy(() => import("./pages/tools/SecurityAudit"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Platform = lazy(() => import("./pages/dashboard/Platform"));
const ComplianceChecker = lazy(() => import("./pages/tools/ComplianceChecker"));
const DarkWebMonitor = lazy(() => import("./pages/tools/DarkWebMonitor"));
const DeviceSecurityScanner = lazy(() => import("./pages/tools/DeviceSecurityScanner"));
const ApiIntegrations = lazy(() => import("./pages/tools/ApiIntegrations"));
const SecurityTraining = lazy(() => import("./pages/tools/SecurityTraining"));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Loading page">
      <div className="animate-spin rounded-full h-10 w-10 border-2 border-border border-t-primary" />
    </div>
  );
}

// Reset scroll position on navigation (but leave in-page #anchors alone)
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

// DashboardLayout handles the auth check and redirect itself.
// The inner Suspense keeps the sidebar/header mounted while a page chunk loads.
function DashboardWrapper({ children }) {
  return (
    <DashboardLayout>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </DashboardLayout>
  );
}

// Legacy /tools/:toolId links -> real tool routes
function LegacyToolRedirect() {
  const { toolId } = useParams();
  return <Navigate to={`/dashboard/tools/${toolId}`} replace />;
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <AuthProvider>
          <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
            <ScrollToTop />
            <Suspense fallback={<div className="min-h-screen bg-background"><PageLoader /></div>}>
            <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<Products />} />
            <Route path="/solutions" element={<Solutions />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:id" element={<BlogPost />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/policies" element={<PoliciesPage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/docs/:id" element={<DocsPage />} />
            <Route path="/api-reference" element={<ApiReference />} />
            <Route path="/developer" element={<DeveloperPortal />} />
            <Route path="/status" element={<StatusPage />} />
            <Route path="/knowledge-base" element={<Navigate to="/docs" replace />} />
            <Route path="/changelog" element={<Changelog />} />
            
            {/* Protected Dashboard Routes */}
            <Route path="/dashboard" element={<DashboardWrapper><Dashboard /></DashboardWrapper>} />
            <Route path="/dashboard/admin" element={<DashboardWrapper><AdminPanel /></DashboardWrapper>} />
            <Route path="/profile" element={<Navigate to="/dashboard/settings" replace />} />
            <Route path="/dashboard/analytics" element={<DashboardWrapper><Analytics /></DashboardWrapper>} />
            <Route path="/dashboard/settings" element={<DashboardWrapper><Settings /></DashboardWrapper>} />
            <Route path="/dashboard/subscription" element={<DashboardWrapper><Subscription /></DashboardWrapper>} />
            <Route path="/dashboard/support" element={<DashboardWrapper><Support /></DashboardWrapper>} />
            <Route path="/dashboard/platform" element={<DashboardWrapper><Platform /></DashboardWrapper>} />
            <Route path="/dashboard/team" element={<DashboardWrapper><TeamManagement /></DashboardWrapper>} />
            <Route path="/dashboard/usage" element={<DashboardWrapper><Usage /></DashboardWrapper>} />
            <Route path="/dashboard/tools" element={<DashboardWrapper><ToolsPage /></DashboardWrapper>} />
            
            {/* Tool Routes */}
            <Route path="/dashboard/tools/password-analyzer" element={<DashboardWrapper><PasswordAnalyzer /></DashboardWrapper>} />
            <Route path="/dashboard/tools/password-generator" element={<DashboardWrapper><PasswordGenerator /></DashboardWrapper>} />
            <Route path="/dashboard/tools/data-breach-scanner" element={<DashboardWrapper><DataBreachScanner /></DashboardWrapper>} />
            <Route path="/dashboard/tools/phishing-detector" element={<DashboardWrapper><PhishingDetector /></DashboardWrapper>} />
            <Route path="/dashboard/tools/network-scanner" element={<DashboardWrapper><NetworkScanner /></DashboardWrapper>} />
            <Route path="/dashboard/tools/encryption-tool" element={<DashboardWrapper><EncryptionTool /></DashboardWrapper>} />
            <Route path="/dashboard/tools/file-integrity-checker" element={<DashboardWrapper><FileIntegrityChecker /></DashboardWrapper>} />
            <Route path="/dashboard/tools/vulnerability-assessment" element={<DashboardWrapper><VulnerabilityAssessment /></DashboardWrapper>} />
            <Route path="/dashboard/tools/security-news" element={<DashboardWrapper><SecurityNews /></DashboardWrapper>} />
            <Route path="/dashboard/tools/two-factor-manager" element={<DashboardWrapper><TwoFactorManager /></DashboardWrapper>} />
            <Route path="/dashboard/tools/secure-notes" element={<DashboardWrapper><SecureNotes /></DashboardWrapper>} />
            <Route path="/dashboard/tools/vpn-manager" element={<DashboardWrapper><VpnManager /></DashboardWrapper>} />
            <Route path="/dashboard/tools/firewall-tool" element={<DashboardWrapper><FirewallTool /></DashboardWrapper>} />
            <Route path="/dashboard/tools/malware-scanner" element={<DashboardWrapper><MalwareScanner /></DashboardWrapper>} />
            <Route path="/dashboard/tools/security-audit" element={<DashboardWrapper><SecurityAudit /></DashboardWrapper>} />
            <Route path="/dashboard/tools/compliance-checker" element={<DashboardWrapper><ComplianceChecker /></DashboardWrapper>} />
            <Route path="/dashboard/tools/dark-web-monitor" element={<DashboardWrapper><DarkWebMonitor /></DashboardWrapper>} />
            <Route path="/dashboard/tools/device-security-scanner" element={<DashboardWrapper><DeviceSecurityScanner /></DashboardWrapper>} />
            <Route path="/dashboard/tools/api-integrations" element={<DashboardWrapper><ApiIntegrations /></DashboardWrapper>} />
            <Route path="/dashboard/tools/security-training" element={<DashboardWrapper><SecurityTraining /></DashboardWrapper>} />
            
            {/* Redirects for legacy / aliased URLs still linked around the app */}
            <Route path="/register" element={<Navigate to="/signup" replace />} />
            <Route path="/tools" element={<Navigate to="/dashboard/tools" replace />} />
            <Route path="/tools/:toolId" element={<LegacyToolRedirect />} />
            <Route path="/dashboard/api-integrations" element={<Navigate to="/dashboard/tools/api-integrations" replace />} />
            <Route path="/api" element={<Navigate to="/api-reference" replace />} />
            <Route path="/docs/api/*" element={<Navigate to="/api-reference" replace />} />
            <Route path="/documentation/api/*" element={<Navigate to="/api-reference" replace />} />
            <Route path="/docs/*" element={<Navigate to="/docs" replace />} />
            <Route path="/documentation/*" element={<Navigate to="/docs" replace />} />
            <Route path="/changelog/*" element={<Navigate to="/changelog" replace />} />
            <Route path="/community" element={<Navigate to="/support" replace />} />

            {/* Catch all route */}
            <Route path="*" element={<NotFound />} />
          </Routes>
            </Suspense>
        </ThemeProvider>
      </AuthProvider>
    </Router>
    </ErrorBoundary>
  );
}

export default App;