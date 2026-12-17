import type { LanyardMember } from "@/components/ui/lanyard-team";

import { MusicFront, MusicBack } from "./music-pass";

// Sample crew from the supplied demo. Local DiceBear Notionists portraits by Zoish (CC0).
export const latelyTeam: LanyardMember[] = [
  {
    name: "Music",
    strap: "ODYSSEY",
    accent: "#F12263",
    front: MusicFront,
    back: MusicBack,
  },
  {
    name: "Youssef Amrani",
    role: "Frontend Engineer",
    location: "Rabat",
    avatar: "/home/lanyard/youssef.svg",
    bio: "React, TypeScript and a soft spot for spring physics.",
    skills: ["React", "TypeScript", "Tailwind"],
  },
  {
    name: "Sara Benali",
    role: "Backend Engineer",
    location: "Marrakech",
    avatar: "/home/lanyard/sara.svg",
    bio: "Ships APIs that stay boring at 3 a.m.",
    skills: ["Laravel", "MySQL", "Redis"],
  },
  {
    name: "Omar Tazi",
    role: "Automation Lead",
    location: "Tangier",
    avatar: "/home/lanyard/omar.svg",
    bio: "If you do it twice, he builds an n8n workflow for it.",
    skills: ["n8n", "Webhooks", "APIs"],
  },
  {
    name: "Nadia Kettani",
    role: "Engineering Manager",
    location: "Remote",
    avatar: "/home/lanyard/nadia.svg",
    bio: "Keeps the team shipping and the standups short.",
    skills: ["Leadership", "Hiring", "Scrum"],
  },
];
