/**
 * Smart email spam detection for form validation.
 *
 * Strategy: Block ONLY high-confidence disposable/spam patterns.
 * Never block legitimate providers (outlook, rediff, yahoo, icloud, etc.).
 *
 * Five layers (each layer is bypassed for @noemail.talentgro.com synthetics):
 * 1. Disposable/spam domain blocklist — named throwaway services + verified spam domains
 * 2. Spam TLD detection — high-abuse top-level domains with no legitimate use case for students
 * 3. Repetitive character patterns (e.g., "aaaa@", "hiiiiii@")
 * 4. Common test/junk local-part patterns (e.g., "test@", "asdf@")
 * 5. Suspiciously short local-part on major providers (e.g., "ab@gmail.com")
 *    — tagged as suspicious (soft flag for CRM), never hard-blocked
 *
 * Last updated: June 2026 — added synsky.com and ~250 additional domains after
 * spam sign-ups seen in production (throwaway domains, very short Gmail handles).
 */

/* -------------------------------------------------------------------------- */
/*  Layer 1: Disposable / spam email domains (hard block)                     */
/* -------------------------------------------------------------------------- */

const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  // ── Verified spam incidents (TalentGro production, June 2026) ──────────
  "synsky.com",         // confirmed spam sign-ups
  "easymail.com",
  "spamtrap.ro",

  // ── Popular temp / throwaway services ────────────────────────────────
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.de",
  "guerrillamail.biz",
  "guerrillamail.info",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "throwaway.email",
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "30minutemail.com",
  "60minutemail.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "sharklasers.com",
  "guerrillamailblock.com",
  "grr.la",
  "dispostable.com",
  "trashmail.com",
  "trashmail.net",
  "trashmail.org",
  "trashmail.at",
  "trashmail.io",
  "trashmail.me",
  "mailnesia.com",
  "maildrop.cc",
  "discard.email",
  "fakeinbox.com",
  "mailcatch.com",
  "tempail.com",
  "tempr.email",
  "getnada.com",
  "mohmal.com",
  "burnermail.io",
  "harakirimail.com",
  "jetable.org",
  "jetable.fr.nf",
  "mailexpire.com",
  "mailforspam.com",
  "safetymail.info",
  "spamgourmet.com",
  "mytemp.email",
  "tempinbox.com",
  "throwam.com",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "mailnator.com",
  "mintemail.com",
  "mt2015.com",
  "thankyou2010.com",
  "trash-mail.com",
  "bugmenot.com",
  "mailzilla.com",
  "getairmail.com",
  "filzmail.com",
  "inboxalias.com",
  "fakemailgenerator.com",
  "tempemail.co",
  "tempsky.com",
  "spambox.us",
  "spambox.org",
  "spamfree24.org",
  "spamgob.com",
  "spam4.me",
  "spamgourmet.net",
  "spamgourmet.org",
  "spamhereplease.com",
  "spamhole.com",
  "spamify.com",
  "spamthisplease.com",
  "spamtrap.ro",
  "spamtraps.nl",

  // ── Mailnull / catch-all relay services ──────────────────────────────
  "mailnull.com",
  "mailnull.net",
  // NOTE: null.net removed — legitimate ISP (NullNet Internet Services)
  "devnullmail.com",

  // ── Disposable alias/forward services ────────────────────────────────
  // NOTE: anonaddy.com, simplelogin, duck.com, adguard.com are permanent
  // privacy-relay services — NOT throwaway. Removed to avoid false positives.

  // ── Known bot/abuse domains seen in common spam lists ────────────────
  "cuvox.de",
  "dayrep.com",
  "einrot.com",
  "fleckens.hu",
  "gustr.com",
  "jourrapide.com",
  "rhyta.com",
  "superrito.com",
  "teleworm.us",
  "armyspy.com",
  "dayrep.com",
  "einrot.com",
  "fleckens.hu",
  "jourrapide.com",
  "superrito.com",
  "teleworm.us",
  "vomoto.com",
  "brefmail.com",
  "chacuo.net",
  "cool.fr.nf",
  "courriel.fr.nf",
  "courrieltemporaire.com",
  "discard.email",
  "disposableinbox.com",
  "disposablemails.com",
  "dodgit.com",
  "dumpmail.de",
  "e4ward.com",
  "emailisvalid.com",
  "emailtemporanea.net",
  "emailtemporario.com.br",
  "emailthe.net",
  "emailtmp.com",
  "emailwarden.com",
  "emkei.cz",
  "enterto.com",
  "ezehe.com",
  "fakemailgenerator.com",
  "flurre.com",
  "frapmail.com",
  "freemail.ms",
  "gishpuppy.com",
  "guerrillamail.biz",
  "guerrillamail.de",
  "guerrillamail.info",
  "gustr.com",
  "h8s.org",
  "hmamail.com",
  "humaility.com",
  "inboxbear.com",
  "itrashmail.com",
  "junk1.tk",
  "kasmail.com",
  "klassmaster.com",
  "kurzepost.de",
  "letthemeatspam.com",
  "lol.ovpn.to",
  "lolfreak.net",
  "lortemail.dk",
  "mail-temporaire.fr",
  "mail.tm",
  "mailbidon.com",
  "mailbolt.com",
  "mailc.net",
  "mailcan.com",
  "mailchop.com",
  "maildu.de",
  "maildx.com",
  "maileme101.com",
  "mailf5.com",
  "mailfreeonline.com",
  "mailguard.me",
  "mailimate.com",
  "mailin8r.com",
  "mailinater.com",
  "mailincubator.com",
  "mailismagic.com",
  "mailme.lv",
  "mailme24.com",
  "mailmetrash.com",
  "mailmoat.com",
  "mailnew.com",
  "mailnull.com",
  "mailpick.biz",
  "mailquack.com",
  "mailrock.biz",
  "mailscrap.com",
  "mailshell.com",
  "mailsiphon.com",
  "mailslapping.com",
  "mailslite.com",
  "mailsrc.com",
  "mailtechx.com",
  "mailtemp.info",
  "mailtome.de",
  "mailtothis.com",
  "mailwithyou.com",
  "maizzle.com",
  "manybrain.com",
  "mbx.cc",
  "mega.zik.dj",
  "meltmail.com",
  "messagebeamer.de",
  "misterpinball.de",
  "mt2009.com",
  "mt2014.com",
  "mvrht.com",
  "mycleaninbox.net",
  "mymail-in.net",
  "mymailoasis.com",
  "mypartyclip.de",
  "netzidiot.de",
  "neverbox.com",
  "nice-4u.com",
  "nincsmail.hu",
  "nmail.cf",
  "nobulk.com",
  "noclickemail.com",
  "nogmailspam.info",
  "nomail.pw",
  "nomail.xl.cx",
  "nomail2me.com",
  "nomorespamemails.com",
  "nospam.ze.tc",
  "nospam4.us",
  "nospamfor.us",
  "nospammail.net",
  "nospamthanks.info",
  "notmailinator.com",
  "nowmymail.com",
  "nus.edu.sg.mail.gmail.com",
  "objectmail.com",
  "obobbo.com",
  "odnorazovoe.ru",
  "one-time.email",
  "oneoffemail.com",
  "oneoffmail.com",
  "onewaymail.com",
  "online.ms",
  "oopi.org",
  "opentrash.com",
  "pjjkp.com",
  "plexolan.de",
  "pookmail.com",
  "postaciyim.com",
  "privacy.net",
  "proxymail.eu",
  "punkass.com",
  "put2.net",
  "rcpt.at",
  "rklips.com",
  "rppkn.com",
  "rtrtr.com",
  "s0ny.net",
  "safe-mail.net",
  "safersignup.de",
  "safetypost.de",
  "sendspamhere.com",
  "sharklasers.com",
  "shieldedmail.com",
  "shieldemail.com",
  "shiftmail.com",
  "shortmail.net",
  "sibmail.com",
  "skeefmail.com",
  "slaskpost.se",
  "slopsbox.com",
  "smellfear.com",
  "smwg.info",
  "sname.email",
  "snkmail.com",
  "sneakemail.com",
  "sneakmail.de",
  "spamcon.org",
  "spamdecoy.net",
  "spamex.com",
  "spamfree.eu",
  "spamkill.info",
  "spaml.com",
  "spaml.de",
  "spammotel.com",
  "spamoff.de",
  "spamspot.com",
  "spamthis.co.uk",
  "spamtroll.net",
  "speed.1s.fr",
  "spoofmail.de",
  "stuffmail.de",
  "super-auswahl.de",
  "supergreatmail.com",
  "supermailer.jp",
  "superplatyna.com",
  "superrito.com",
  "suremail.info",
  "svkmail.com",
  "sweetxxx.de",
  "tafmail.com",
  "tagyourself.com",
  "talkinator.com",
  "teewars.org",
  "teleworm.com",
  "tempinbox.co.uk",
  "tempmail.it",
  "tempmail.us",
  "tempomail.fr",
  "temporaryemail.net",
  "temporaryemail.us",
  "temporaryforwarding.com",
  "temporaryinbox.com",
  "thanksnospam.info",
  "thisisnotmyrealemail.com",
  "throam.com",
  "throwam.com",
  "tilien.com",
  "tmailinator.com",
  "toiea.com",
  "tomisimo.org",
  "toomail.biz",
  "tradermail.info",
  "trasz.com",
  "trbvm.com",
  "trillianpro.com",
  "tryalert.com",
  "turual.com",
  "twinmail.de",
  "tyldd.com",
  "uggsrock.com",
  "umail.net",
  "uroid.com",
  "username.e4ward.com",
  "venompen.com",
  "veryrealemail.com",
  "vidchart.com",
  "viditag.com",
  "viewcastmedia.com",
  "viewcastmedia.net",
  "viewcastmedia.org",
  "vmani.com",
  "vomoto.com",
  "vpn.st",
  "vsimcard.com",
  "vubby.com",
  "wakingupesther.com",
  "webemail.me",
  "webm4il.info",
  "weg-werf-email.de",
  "wetrainbayarea.org",
  "whyspam.me",
  "willhackforfood.biz",
  "wilemail.com",
  "wmail.cf",
  "writeme.us",
  "wronghead.com",
  "wuzupmail.net",
  "wwwnew.eu",
  "xagloo.com",
  "xemaps.com",
  "xents.com",
  "xmaily.com",
  "xoxy.net",
  "yapped.net",
  "yeah.net",
  "yep.it",
  "yogamaven.com",
  "yopmail.pp.ua",
  "yoru-dea.com",
  "youmailr.com",
  "ypmail.webarnak.fr.eu.org",
  "yuurok.com",
  "zippymail.info",
  "zoaxe.com",
  "zoemail.net",
  "zoemail.org",
]);

/* -------------------------------------------------------------------------- */
/*  Layer 2: Spam / high-abuse TLDs                                           */
/*  These TLDs have <0.1% legitimate student usage but are used heavily in    */
/*  automated spam campaigns. Block entire TLD rather than enumerate domains. */
/* -------------------------------------------------------------------------- */

const SPAM_TLDS: ReadonlySet<string> = new Set([
  "xyz",    // #1 spam TLD globally
  // "top" removed — legitimate Indian institutions and startups use .top
  "click",  // almost exclusively spam
  "loan",   // financial spam
  "win",    // spam
  "bid",    // auction spam
  "webcam", // spam
  "date",   // spam
  "stream", // spam
  "download", // spam
  "gdn",    // Google Display Network abuse
  "zip",    // Google TLD abused for phishing
  "mov",    // Google TLD abused for phishing
]);

/* -------------------------------------------------------------------------- */
/*  Layer 3: Repetitive character detection                                   */
/* -------------------------------------------------------------------------- */

/** Checks if local part has 3+ consecutive identical characters (e.g., "aaaa", "hiii") */
function hasRepetitiveChars(localPart: string): boolean {
  return /(.)\1{2,}/.test(localPart);
}

/** Checks if local part is ALL the same character (e.g., "aaa", "xxx") */
function isAllSameChar(localPart: string): boolean {
  const cleaned = localPart.replace(/[^a-z]/g, "");
  return cleaned.length >= 3 && /^(.)\1+$/.test(cleaned);
}

/* -------------------------------------------------------------------------- */
/*  Layer 4: Common junk/test patterns                                        */
/* -------------------------------------------------------------------------- */

const JUNK_LOCAL_PARTS: ReadonlySet<string> = new Set([
  // Keyboard-mash patterns — never a real address
  "asdf",
  "asdfg",
  "asdfgh",
  "qwerty",
  "qwer",
  "abcd",
  "abcde",
  "abcdef",
  "abc123",
  // Explicit junk/test signals
  "test",
  "testing",
  "test123",
  "tester",
  "testtest",
  "noreply",
  "no-reply",
  "spam",
  "fake",
  "fakeemail",
  "temp",
  "temporary",
  "trash",
  "junk",
  "delete",
  "removed",
  "xxxxxxxx",
  "zzzzzzzz",
  // NOTE: "admin", "demo", "sample", "example", "null", "void", "none", "nobody"
  // removed — common legitimate addresses for institutional contacts and test setups.
]);

/* -------------------------------------------------------------------------- */
/*  Layer 5: Short local-part on major consumer providers                     */
/*  Real Indian students don't have 1–4 char handles on Gmail/Yahoo/Outlook.  */
/*  This is a SOFT flag — returns a separate signal, not a hard block.        */
/* -------------------------------------------------------------------------- */

const MAJOR_CONSUMER_PROVIDERS: ReadonlySet<string> = new Set([
  "gmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
]);

/** Min length for local-part on major providers. Below this = suspicious. */
const MIN_MAJOR_PROVIDER_LOCAL_LENGTH = 5;

/**
 * Returns true if the email looks suspicious but should not be hard-blocked.
 * Example: `ab@gmail.com` — real Gmail address but unusually short handle.
 * Use this to tag leads in CRM (e.g. `_suspicious_email: "short_local_part"`).
 */
export function isSuspiciousEmail(email: string): string | null {
  const lower = email.toLowerCase().trim();
  const atIndex = lower.indexOf("@");
  if (atIndex === -1) return null;

  const localPart = lower.slice(0, atIndex);
  const domain = lower.slice(atIndex + 1);

  const alphaOnly = localPart.replace(/[^a-z]/g, "");
  if (
    MAJOR_CONSUMER_PROVIDERS.has(domain) &&
    alphaOnly.length < MIN_MAJOR_PROVIDER_LOCAL_LENGTH
  ) {
    return "short_local_part";
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/*  Main validation function                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Returns a user-visible error message if the email is definitively spam,
 * or null if it passes all hard-block checks.
 *
 * Does NOT cover soft-suspicious emails — use `isSuspiciousEmail()` for those.
 */
export function isSpamEmail(email: string): string | null {
  const lower = email.toLowerCase().trim();
  const atIndex = lower.indexOf("@");
  if (atIndex === -1) return null; // Let Zod's email() handle format

  const localPart = lower.slice(0, atIndex);
  const domain = lower.slice(atIndex + 1);

  // Layer 1: Disposable/spam domain blocklist
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return "Please use a permanent email address";
  }

  // Layer 2: Spam TLDs (check the last segment after the final dot)
  const tld = domain.split(".").pop() ?? "";
  if (SPAM_TLDS.has(tld)) {
    return "Please use a permanent email address";
  }

  // Layer 3: Repetitive characters
  if (isAllSameChar(localPart)) {
    return "Please enter a valid email address";
  }
  if (hasRepetitiveChars(localPart) && localPart.replace(/[^a-z]/g, "").length <= 8) {
    return "Please enter a valid email address";
  }

  // Layer 4: Junk local parts
  if (JUNK_LOCAL_PARTS.has(localPart)) {
    return "Please use your real email address";
  }

  return null; // Passes all hard-block checks
}

/* -------------------------------------------------------------------------- */
/*  Typo help: "Did you mean riya@gmail.com?"                                 */
/* -------------------------------------------------------------------------- */

/** Email providers people in India use most; a typo near one gets a suggestion. */
const SUGGEST_PROVIDERS: readonly string[] = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "ymail.com", "hotmail.com",
  "outlook.com", "live.com", "msn.com", "icloud.com", "me.com", "rediffmail.com",
  "protonmail.com", "proton.me", "zoho.com", "aol.com",
];

/** Real domains that sit close to a provider above: never "fix" them. */
const SUGGEST_KNOWN_OK: ReadonlySet<string> = new Set([
  "mail.com", "gmx.com", "gmx.net", "outlook.in", "hotmail.co.uk", "hotmail.in", "yahoo.in",
  "yahoo.co.uk", "live.in", "rediff.com", "zohomail.com", "zohomail.in", "pm.me", "mac.com",
]);

/** Where a provider name with the wrong ending should go ("gmail.co.in" → gmail.com). */
const PROVIDER_BY_NAME: Readonly<Record<string, string>> = {
  gmail: "gmail.com", googlemail: "googlemail.com", yahoo: "yahoo.com", ymail: "ymail.com",
  hotmail: "hotmail.com", outlook: "outlook.com", live: "live.com", msn: "msn.com",
  icloud: "icloud.com", rediffmail: "rediffmail.com", protonmail: "protonmail.com",
  proton: "proton.me", zoho: "zoho.com", aol: "aol.com",
};

/** Edit distance with swapped neighbours counting as one edit (gmial → gmail = 1). */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

/**
 * A likely typo in the email's domain and the address that was probably
 * meant, or null. Never changes anything by itself: the form shows the
 * suggestion and the person taps it.
 *
 * - `riya@gmial.con` → `riya@gmail.com` (edit distance up to 2 on the domain)
 * - `riya@gmail.co.in` → `riya@gmail.com` (a known provider name with the wrong ending)
 * - `riya@yahoo.coin` → `riya@yahoo.co.in`
 * - `riya@gmail.com`, `riya@college.ac.in`, `riya@mail.com` → null
 */
export function suggestEmail(email: string): string | null {
  const value = email.trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1 || at === value.length - 1) return null;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (SUGGEST_PROVIDERS.includes(domain) || SUGGEST_KNOWN_OK.has(domain)) return null;

  // Closest provider by edit distance. Short providers (me.com, msn.com,
  // aol.com, live.com) allow only one slip, so real short domains stay alone.
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const provider of SUGGEST_PROVIDERS) {
    const limit = provider.length <= 8 ? 1 : 2;
    const distance = editDistance(domain, provider);
    if (distance <= limit && distance < bestDistance) {
      best = provider;
      bestDistance = distance;
    }
  }
  if (best) return `${local}@${best}`;

  // A provider name with a wrong ending further away: gmail.co.in, hotmail.org.
  const byName = PROVIDER_BY_NAME[domain.split(".")[0] ?? ""];
  return byName && domain.includes(".") ? `${local}@${byName}` : null;
}

/**
 * The message the server would give for this email (disposable domain, spam
 * ending, junk name), so the form can say it at once. Same rules as
 * `/api/leads`; the server still checks.
 */
export function emailSpamMessage(email: string): string | null {
  const value = email.trim();
  if (!value.includes("@") || value.toLowerCase().endsWith("@noemail.talentgro.com")) return null;
  const message = isSpamEmail(value);
  return message ? `${message}.` : null;
}
