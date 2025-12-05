import { firebaseAuth, firebaseDb } from "@/lib/firebase";
import {
  doc,
  increment,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

export type SubmitVoteInput = {
  candidateId: string;
  voterName: string;
  candidateName?: string;
};

export async function submitVote({ candidateId, voterName, candidateName }: SubmitVoteInput): Promise<void> {
  const currentUser = firebaseAuth.currentUser;

  if (!currentUser) {
    throw new Error("unauthenticated");
  }

  const voterRef = doc(firebaseDb, "votes", currentUser.uid);
  const candidateRef = doc(firebaseDb, "candidates", candidateId);

  await runTransaction(firebaseDb, async (transaction) => {
    const voterSnapshot = await transaction.get(voterRef);
    if (voterSnapshot.exists()) {
      throw new Error("already-voted");
    }

    const candidateSnapshot = await transaction.get(candidateRef);
    if (!candidateSnapshot.exists()) {
      throw new Error("candidate-not-found");
    }

    transaction.set(voterRef, {
      candidateId,
      candidateName: candidateName ?? null,
      voterName,
      voterEmail: currentUser.email ?? null,
      votedAt: serverTimestamp(),
    });

    transaction.update(candidateRef, {
      votes: increment(1),
      updatedAt: serverTimestamp(),
    });
  });
}
