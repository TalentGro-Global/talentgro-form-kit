/**
 * Made-up demo contacts: 6,245 rows by default, the same every time (seeded).
 * Every name is a made-up mix, every email ends in `.test` (a domain that can
 * never receive mail), and the phone numbers start with 00000, which no real mobile number does.
 */
export type Stage = 'Lead' | 'Qualified' | 'Customer';

export interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string | null;
  stage: Stage;
  source: string;
  tags: string[];
  lastActivity: number;
  owner: string;
}

const FIRST = ['Aadhya', 'Rahul', 'Ruchi', 'Divya', 'Tejas', 'Myra', 'Karthik', 'Simran', 'Ananya', 'Varun', 'Vihaan', 'Aditya', 'Mehak', 'Ira', 'Kabir', 'Riya', 'Arjun', 'Diya', 'Ishaan', 'Saanvi', 'Rohan', 'Tara', 'Neel', 'Pooja'];
const LAST = ['Agarwal', 'Chatterjee', 'Iyer', 'Joshi', 'Zaveri', 'Das', 'Mathur', 'Bhatia', 'Menon', 'Banerjee', 'Khan', 'Gill', 'Sarkar', 'Bansal', 'Chopra', 'Choudhary', 'Bose', 'Kulkarni', 'Nair', 'Reddy', 'Sethi', 'Pillai'];
export const CITIES = ['Kochi', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Bengaluru', 'Chennai', 'Bhopal', 'Lucknow', 'Guwahati', 'Pune', 'Delhi', 'Mumbai', 'Hyderabad', 'Chandigarh', 'Indore', 'Patna'];
export const STAGES: Stage[] = ['Lead', 'Qualified', 'Customer'];
export const SOURCES = ['Website', 'WhatsApp', 'Referral', 'Import', 'Webinar', 'Campus Visit'];
export const TAGS = ['Alumni', 'Scholarship', 'Parent', 'Engineering', 'MBA', 'Follow Up', 'Hostel'];
export const OWNERS = ['Team North', 'Team South', 'Team East', 'Team West', 'Team Central'];
const DOMAINS = ['school.test', 'post.test', 'inbox.test', 'campusmail.test'];

/** A fixed "now" so screenshots never change: 13 Dec 2026, 6:00 PM IST. */
export const NOW = Date.UTC(2026, 11, 13, 12, 30);

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function makeContacts(count = 6245, seed = 42): Contact[] {
  const rand = seeded(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
  const out: Contact[] = [];
  for (let i = 0; i < count; i += 1) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const tagCount = rand() < 0.45 ? 0 : rand() < 0.7 ? 1 : 2;
    const tags = new Set<string>();
    while (tags.size < tagCount) tags.add(pick(TAGS));
    const digits = () => String(Math.floor(rand() * 90000) + 10000);
    out.push({
      id: `c${String(i + 1)}`,
      name: `${first} ${last}`,
      email: `${first}.${last}${String(Math.floor(rand() * 99) + 1)}@${pick(DOMAINS)}`.toLowerCase(),
      // Starts with 00000, which no real Indian mobile number does: never a real person's number.
      phone: `+91 00000 ${digits()}`,
      city: rand() < 0.06 ? null : pick(CITIES),
      stage: rand() < 0.5 ? 'Lead' : rand() < 0.5 ? 'Qualified' : 'Customer',
      source: pick(SOURCES),
      tags: [...tags],
      lastActivity: NOW - Math.floor(rand() * 120 * 86_400_000),
      owner: pick(OWNERS),
    });
  }
  return out;
}

/** "Just now", "12 min ago", "2 h ago", "Yesterday", "5 days ago", then "3 Nov". */
export function formatAgo(ms: number): string {
  const min = Math.round((NOW - ms) / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${String(min)} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${String(h)} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'Yesterday';
  if (d < 7) return `${String(d)} days ago`;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(ms);
}
