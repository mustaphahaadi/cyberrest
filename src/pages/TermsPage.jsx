import LegalPage from "../components/LegalPage"

const SECTIONS = [
  ["Your account", "You must give a real email address and keep your password and two-factor codes to yourself. You are responsible for what happens under your account. Tell us quickly if you think someone else has used it."],
  ["Workspaces", "The person who signs up without an invitation is the admin of a new workspace. Admins can see members' activity, change roles, reset passwords, remove people and delete the workspace. If you join through your employer, your employer controls the workspace."],
  ["What you may not do", ["Scan, test or look up systems, accounts or addresses you do not own or have permission to check.", "Use the service to break the law, attack others or spread malware.", "Try to reach other customers' data, overload the service or get around plan limits.", "Resell the service without our written agreement."]],
  ["Your content", "What you enter stays yours. You let us store and process it only to run the service for you. Secure Notes and the Two-Factor Manager are encrypted in your browser, so we cannot read them or recover them if you lose the passphrase."],
  ["Paid plans", "Prices are shown before you pay. Paid plans renew automatically each month or year until you cancel. You can cancel at any time on the billing page, and the plan stays active until the end of the period you paid for. Deleting a workspace ends its plan at once. Except where the law says otherwise, payments are not refunded. We will tell you before a price change affects your next renewal."],
  ["What the tools can and cannot do", "CyberRest gives information and guidance. It does not find every weakness, and a clean result does not prove that something is safe. It is not a replacement for a professional security assessment or legal advice."],
  ["Availability", "We work to keep the service running, but we do not promise a particular uptime. Features may change. Some checks depend on public services that we do not control."],
  ["Ending the agreement", "You can delete your account or workspace at any time in Settings. We may suspend a workspace that breaks these terms or puts others at risk. Where we reasonably can, we will tell you first."],
  ["Liability", "The service is provided as it is. As far as the law allows, we are not liable for indirect losses or for lost profit or data, and our total liability is limited to what you paid us in the 12 months before the claim. Nothing here removes rights that the law does not allow us to remove."],
  ["Changes to these terms", "If we make an important change, we will tell workspace admins before it takes effect."],
]

export default function TermsPage() {
  return <LegalPage title="Terms of Service" updated="1 January 2027" intro="These terms apply when you use CyberRest. By creating an account you agree to them." sections={SECTIONS} />
}
