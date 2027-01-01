import LegalPage from "../components/LegalPage"

const SECTIONS = [
  ["What we store", [
    "Account details: name, email, and company and phone if you add them. Passwords are stored only as a one-way hash.",
    "Sign-in records: IP address, browser and time, so you can see your devices and we can spot misuse.",
    "Activity: which tool you ran, when, and a short result summary.",
    "What you save: settings, tickets, and course and audit progress. Secure Notes and the Two-Factor Manager reach us already encrypted, and we cannot read them.",
    "An audit log of sign-ins and admin actions in each workspace.",
    "Messages you send through the contact form, and newsletter sign-ups.",
  ]],
  ["What stays on your device", "Encryption, password checks and generation, file scanning and hashing, phishing checks and VPN keys run in your browser. Passwords, files and messages you check there are not sent to us."],
  ["Who else receives data", "We do not sell your data and there are no advertising or tracking scripts. These services receive only what they need:", [
    "Stripe handles payments. We never see your card number. Stripe receives your email address.",
    "Resend delivers our email, when email is turned on.",
    "Have I Been Pwned receives the first 5 characters of a password's hash, and an email address only when you look one up.",
    "OSV.dev receives package names and versions, and Cloudflare DNS receives domain names, when you run those checks.",
    "Slack, Discord or your own address receive alerts if a workspace admin connects them.",
  ]],
  ["Who in your workspace can see what", "Workspace admins see members' names, email addresses, activity and tickets, and the audit log. They cannot open your encrypted vaults. Other customers cannot see your workspace. The people who run CyberRest can see workspace names, plans, contact addresses and requests sent to support."],
  ["Cookies", "We use one cookie, which keeps you signed in. Your browser also remembers your light or dark theme. Neither is used for tracking."],
  ["How long we keep it", "We keep your data while your account exists. When you delete it, the data is removed at once from the live system. Backups expire on a schedule, normally after 14 days. Your workspace's audit log keeps the record of your actions until the workspace itself is deleted."],
  ["Your choices", "In Settings, under Your data, you can download what we hold about you or delete your account. You can correct your details under Account. Depending on where you live, you may also have the right to object to or limit how we use your data, and to complain to your data protection authority."],
  ["Security", "Connections are encrypted, two-factor sign-in is available to everyone, and two-factor secrets are encrypted in our database. No system is perfectly secure. If a breach affects you, we will tell you as the law requires."],
]

export default function PrivacyPolicyPage() {
  return <LegalPage title="Privacy Policy" updated="1 January 2027" intro="This explains what CyberRest stores, why, and what you can do about it." sections={SECTIONS} />
}
