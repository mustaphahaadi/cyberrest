/** Question banks for the audit and compliance tools. `weight` is how much an answer counts; `path` links to a tool that helps. */
export const AUDIT = [
  { name: "Accounts", items: [
    { id: "unique", weight: 3, q: "Every important account has its own password", fix: "Replace reused passwords, starting with email and banking.", path: "/dashboard/tools/password-generator" },
    { id: "manager", weight: 2, q: "Passwords are kept in a password manager", fix: "Move passwords out of notes, spreadsheets and memory." },
    { id: "mfa", weight: 3, q: "Two-factor sign-in is on for email, banking and admin accounts", fix: "Turn it on, email first, because email resets everything else.", path: "/dashboard/tools/two-factor-manager" },
    { id: "breach", weight: 2, q: "Passwords have been checked against known breaches", fix: "Check them and change any that have leaked.", path: "/dashboard/tools/data-breach-scanner" },
    { id: "offboard", weight: 2, q: "Access is removed when someone leaves", fix: "List every shared account and assign someone to close access the same day.", path: "/dashboard/team" },
  ] },
  { name: "Devices", items: [
    { id: "updates", weight: 3, q: "Automatic updates are on for systems, browsers and phones", fix: "Turn on automatic updates and restart when asked." },
    { id: "disk", weight: 2, q: "Laptops and phones use full-disk encryption", fix: "Turn on BitLocker, FileVault or LUKS. Phones encrypt when a passcode is set." },
    { id: "lock", weight: 1, q: "Screens lock within 5 minutes", fix: "Set a short lock timer with a PIN or biometrics.", path: "/dashboard/tools/device-security-scanner" },
    { id: "malware", weight: 2, q: "Malware protection is active on every computer", fix: "Turn on the built-in protection at least, such as Microsoft Defender." },
    { id: "admin", weight: 1, q: "Daily work uses a standard account, not an administrator", fix: "Create a separate admin account and use it only for installs." },
  ] },
  { name: "Network", items: [
    { id: "wifi", weight: 2, q: "Wi-Fi uses WPA2 or WPA3 with a strong password", fix: "Change the mode in the router settings. Never use WEP or an open network." },
    { id: "router", weight: 3, q: "The router's default admin password was changed and its firmware is current", fix: "Sign in to the router, set a new password and update it." },
    { id: "ports", weight: 2, q: "Only services you need are reachable", fix: "Scan your devices and close what you do not recognise.", path: "/dashboard/tools/network-scanner" },
    { id: "guest", weight: 1, q: "Guests and smart devices are on a separate network", fix: "Turn on the router's guest network." },
  ] },
  { name: "Data and response", items: [
    { id: "backup", weight: 3, q: "Important data is backed up automatically, with one copy offline or off-site", fix: "Follow 3-2-1: three copies, two kinds of storage, one elsewhere." },
    { id: "restore", weight: 2, q: "A restore was tested in the last 6 months", fix: "Restore one file and one full system to prove the backup works." },
    { id: "email", weight: 2, q: "Your domain has SPF and DMARC set", fix: "Check the domain and add what is missing.", path: "/dashboard/tools/network-scanner" },
    { id: "deps", weight: 2, q: "Software you build is checked for vulnerable packages", fix: "Scan your lockfile.", path: "/dashboard/tools/vulnerability-assessment" },
    { id: "plan", weight: 2, q: "People know who to call and what to do in an incident", fix: "Write one page: who decides, who to call, what to unplug." },
    { id: "training", weight: 1, q: "Everyone has had phishing training this year", fix: "Start with the short course here.", path: "/dashboard/tools/security-training" },
  ] },
]

export const FRAMEWORKS = {
  gdpr: { name: "GDPR", about: "EU personal data", controls: [
    ["Art. 5, 6", "Every use of personal data has a documented purpose and legal basis"], ["Art. 7", "Consent is freely given, recorded and as easy to withdraw as to give"],
    ["Art. 13, 14", "A clear privacy notice is given when data is collected"], ["Art. 15–22", "Requests to access, correct, delete or export data are answered within one month"],
    ["Art. 25", "New systems collect only the data they need by default"], ["Art. 28", "Every processor has a signed data processing agreement"],
    ["Art. 30", "Records of processing activities are kept"], ["Art. 32", "Data is protected with encryption, access control and tested recovery"],
    ["Art. 33, 34", "Breaches can be reported to the authority within 72 hours"], ["Art. 35", "Impact assessments are done for high-risk processing"],
    ["Art. 37", "A data protection officer is named where required"], ["Art. 44–49", "Transfers outside the EEA have a valid safeguard"],
  ] },
  hipaa: { name: "HIPAA", about: "US health information", controls: [
    ["§164.308(a)(1)", "A risk analysis is done and its risks are managed"], ["§164.308(a)(2)", "A security official is named"],
    ["§164.308(a)(3)", "Staff access matches their role and ends when they leave"], ["§164.308(a)(5)", "Staff receive security awareness training"],
    ["§164.308(a)(6)", "Security incidents are identified, handled and documented"], ["§164.308(a)(7)", "Backup, disaster recovery and emergency plans exist"],
    ["§164.308(b)", "Business associate agreements are signed"], ["§164.310", "Facilities, workstations and devices are physically protected"],
    ["§164.312(a)", "Each user has a unique ID and sessions log off automatically"], ["§164.312(b)", "System activity involving health data is logged and reviewed"],
    ["§164.312(d)", "People and systems are authenticated before access"], ["§164.312(e)", "Health data is protected in transit"], ["§164.404", "Affected people are notified of breaches within 60 days"],
  ] },
  pci: { name: "PCI DSS 4.0", about: "Payment cards", controls: [
    ["Req. 1", "Network security controls limit traffic to the card environment"], ["Req. 2", "Vendor defaults are changed and systems are hardened"],
    ["Req. 3", "Stored card data is minimised and unreadable, and security codes are never kept"], ["Req. 4", "Card data is encrypted over public networks"],
    ["Req. 5", "Systems are protected from malware"], ["Req. 6", "Software is developed securely and patched promptly"],
    ["Req. 7", "Access to card data is limited to those who need it"], ["Req. 8", "Users are uniquely identified, with MFA into the card environment"],
    ["Req. 9", "Physical access to card data is restricted"], ["Req. 10", "Access is logged and logs are reviewed"],
    ["Req. 11", "Systems are scanned quarterly and penetration tested yearly"], ["Req. 12", "A security policy and incident response plan are maintained"],
  ] },
  iso27001: { name: "ISO 27001:2022", about: "Security management", controls: [
    ["Cl. 4", "The scope of the management system is defined"], ["Cl. 5", "Leadership approves the policy and assigns responsibilities"],
    ["Cl. 6", "Risks are assessed and a Statement of Applicability is kept"], ["Cl. 7", "People are competent, and documents are controlled"],
    ["Cl. 9", "Internal audits and management reviews take place"], ["Cl. 10", "Nonconformities are corrected and tracked"],
    ["A.5.9", "An inventory of information and assets is kept"], ["A.5.15", "Access control rules are set and reviewed"], ["A.5.19", "Supplier security is managed"],
    ["A.5.24", "Incident management is planned"], ["A.6.3", "Staff get security awareness training"], ["A.8.8", "Technical vulnerabilities are managed"],
    ["A.8.13", "Backups are kept and tested"], ["A.8.15", "Activity is logged and logs are protected"], ["A.8.24", "Cryptography is used by defined rules"],
  ] },
  sox: { name: "SOX (IT controls)", about: "US financial reporting", controls: [
    ["Access", "Access to financial systems is approved, and reviewed at least quarterly"], ["Access", "Duties are separated so nobody can both make and approve a change"],
    ["Access", "Privileged access is limited and monitored"], ["Access", "Leavers lose access promptly"], ["Change", "Changes to financial systems are tested and approved before release"],
    ["Change", "Developers cannot release to production on their own"], ["Operations", "Financial data is backed up and restores are tested"],
    ["Operations", "Failed jobs and interfaces are found and resolved"], ["Reporting", "Spreadsheets used for reporting are controlled"],
    ["Governance", "Service provider SOC 1 reports are reviewed"], ["Governance", "Evidence of controls is kept for auditors"],
  ] },
}

export const scoreAudit = (answers) => {
  const items = AUDIT.flatMap((g) => g.items).filter((i) => answers[i.id] && answers[i.id] !== "na")
  const total = items.reduce((n, i) => n + i.weight, 0)
  if (!total) return null
  return Math.round((items.reduce((n, i) => n + i.weight * ({ yes: 1, partly: 0.5 }[answers[i.id]] || 0), 0) / total) * 100)
}
