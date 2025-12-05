import { collection, doc, getDocs, writeBatch } from "firebase/firestore";

import { firebaseDb } from "@/lib/firebase";

type CandidateSeed = {
  id: string;
  name: string;
  nickname: string;
  program: string;
  slogan: string;
  image: string;
  gradient: [string, string];
  initiatives: string[];
  votes: number;
};

export const defaultCandidates: CandidateSeed[] = [
  {
    id: "andi",
    name: "Andi Pratama",
    nickname: "Andi",
    program: "Informatika 2022",
    slogan: "Inovasi kampus, kolaborasi tanpa batas.",
    image: "https://images.unsplash.com/photo-1544723795-3fb6469f5b39?auto=format&fit=crop&w=320&q=80",
    gradient: ["#38bdf8", "#0ea5e9"],
    initiatives: ["Smart Campus", "Startup Hub", "Workshop AI"],
    votes: 0,
  },
  {
    id: "susi",
    name: "Susi Anindya",
    nickname: "Susi",
    program: "Informatika 2023",
    slogan: "Empati, kolaborasi, dan aksi nyata.",
    image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=320&q=80",
    gradient: ["#f472b6", "#ec4899"],
    initiatives: ["Mental Health Day", "Tech Sisters", "Community Lab"],
    votes: 0,
  },
];

let hasSeeded = false;

export async function seedCandidatesIfNeeded(): Promise<void> {
  if (hasSeeded) {
    return;
  }

  const candidatesRef = collection(firebaseDb, "candidates");
  const snapshot = await getDocs(candidatesRef);

  if (!snapshot.empty) {
    hasSeeded = true;
    return;
  }

  const batch = writeBatch(firebaseDb);
  defaultCandidates.forEach((candidate) => {
    const candidateRef = doc(candidatesRef, candidate.id);
    batch.set(candidateRef, candidate);
  });

  await batch.commit();
  hasSeeded = true;
}
