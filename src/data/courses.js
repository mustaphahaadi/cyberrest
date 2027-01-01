/** Short lessons with a quiz. `answer` is the index of the correct option. */
export const COURSES = [
  { id: "phishing", title: "Spotting phishing", minutes: 5, lessons: [
    ["Slow down", "Most phishing works by rushing you. A message that threatens to close your account, promises money or claims to be your boss is asking you not to think. Waiting five minutes costs nothing."],
    ["Read the real address", "Look at the domain just before the first single slash. In paypal.com.secure-login.xyz/verify the real site is secure-login.xyz. On a phone, press and hold a link to see it."],
    ["Go there yourself", "Do not use the link or phone number in the message. Open the site from a bookmark, or call the number on your card. Report the message, even if you already clicked."],
  ], quiz: [
    { q: "Who controls https://microsoft.com.account-check.top/login?", options: ["Microsoft", "The owner of account-check.top", "Your email provider"], answer: 1 },
    { q: "Your manager texts from a new number asking for gift cards. What should you do?", options: ["Buy them, it is urgent", "Reply asking if it is really them", "Call your manager on the number you already have"], answer: 2 },
    { q: "You typed your password into a fake page. What comes first?", options: ["Change that password and tell IT", "Delete the email", "Wait to see if anything happens"], answer: 0 },
  ] },
  { id: "passwords", title: "Passwords and sign-in", minutes: 5, lessons: [
    ["Length beats cleverness", "Swapping letters for symbols barely slows an attacker. Length does. Four or more random words, or 16 random characters, are strong enough."],
    ["One password per account", "When a site is breached, attackers try the same email and password everywhere else. A password manager makes unique passwords practical."],
    ["Add a second step", "With two-factor sign-in, a stolen password is not enough. Passkeys and security keys are best, then authenticator apps, then text messages. Never read a code out to someone who contacts you."],
  ], quiz: [
    { q: "Which password is strongest?", options: ["P@ssw0rd!", "Summer2026", "a random 20-character string"], answer: 2 },
    { q: "Why is reusing a password risky?", options: ["Sites compare passwords", "One breach opens your other accounts", "It expires sooner"], answer: 1 },
    { q: "Someone from \"support\" asks for the code you just received. You should:", options: ["Refuse and hang up", "Give it if they know your name", "Give only half"], answer: 0 },
  ] },
  { id: "social", title: "Social engineering", minutes: 4, lessons: [
    ["People are the way in", "Attackers often ask rather than break in. They use authority, fear, kindness or curiosity, and research you online first."],
    ["Verify through another channel", "For changes to payments, passwords or access, confirm with a contact you already have. Voices and video can be faked, so a familiar voice is not proof."],
    ["Doors count too", "Do not let strangers follow you through a secure door or plug in a USB stick you found. Being polite and checking a badge can go together."],
  ], quiz: [
    { q: "A supplier emails new bank details. You should:", options: ["Update them", "Call a known contact at the supplier", "Reply to the email to confirm"], answer: 1 },
    { q: "You find a USB stick in the car park. You:", options: ["Plug it in to find the owner", "Hand it to IT without plugging it in", "Take it home"], answer: 1 },
    { q: "A familiar voice on the phone is:", options: ["Proof of identity", "Not proof, as voices can be cloned", "Enough for small payments"], answer: 1 },
  ] },
  { id: "incident", title: "Responding to an incident", minutes: 6, lessons: [
    ["Report first", "Tell the responsible person at once, even if you are unsure. Early reports limit damage, and hiding a mistake makes it worse."],
    ["Contain without destroying evidence", "Disconnect the device from the network, but do not wipe it. Memory and logs show what happened. Write down times and what you saw."],
    ["Recover and learn", "Change exposed passwords from a clean device, restore from a backup made before the incident, and check legal deadlines. Afterwards ask what allowed it, not who to blame."],
  ], quiz: [
    { q: "A computer shows a ransom note. First:", options: ["Disconnect it from the network", "Pay quickly", "Reinstall it"], answer: 0 },
    { q: "Why not wipe the device straight away?", options: ["It takes too long", "You would lose evidence of what happened", "The warranty"], answer: 1 },
    { q: "From where should you change exposed passwords?", options: ["The infected device", "A clean device", "It does not matter"], answer: 1 },
  ] },
]
