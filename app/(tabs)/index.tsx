import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { firebaseAuth, firebaseDb } from "@/lib/firebase";
import { defaultCandidates } from "@/lib/seed";
import { submitVote } from "@/lib/votes";
import { signOut } from "firebase/auth";
import { collection, doc, onSnapshot } from "firebase/firestore";


type Candidate = {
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

export default function IndexScreen() {
  const router = useRouter();
  const auth = firebaseAuth;
  const [namaPemilih, setNamaPemilih] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(true);
  const [votingCandidateId, setVotingCandidateId] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedCandidateId, setVotedCandidateId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const candidatesRef = collection(firebaseDb, "candidates");
    const unsubscribe = onSnapshot(candidatesRef, (snapshot) => {
      if (snapshot.empty) {
        setCandidates(defaultCandidates.map((item) => ({
          ...item,
          votes: typeof item.votes === "number" ? item.votes : 0,
        })));
        setCandidatesLoading(false);
        return;
      }

      const fromFirestore: Candidate[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Partial<Candidate>;
        const fallback = defaultCandidates.find((item) => item.id === docSnap.id) ?? defaultCandidates[0];
        const fallbackVotes = typeof fallback?.votes === "number" ? fallback.votes : 0;
        const gradient: [string, string] = Array.isArray(data.gradient) && data.gradient.length >= 2
          ? [String(data.gradient[0]), String(data.gradient[1])]
          : fallback.gradient;

        return {
          id: docSnap.id,
          name: data.name ?? "Tanpa Nama",
          nickname: data.nickname ?? data.name ?? docSnap.id,
          program: data.program ?? "",
          slogan: data.slogan ?? "",
          image: data.image ?? fallback.image,
          gradient,
          initiatives: Array.isArray(data.initiatives)
            ? data.initiatives.map((item) => String(item))
            : [],
          votes: typeof data.votes === "number" ? data.votes : fallbackVotes,
        };
      }).sort((a, b) => a.name.localeCompare(b.name));

      setCandidates(fromFirestore);
      setCandidatesLoading(false);
    }, (error) => {
      console.error("Gagal memuat kandidat", error);
      setCandidates(defaultCandidates.map((item) => ({
        ...item,
        votes: typeof item.votes === "number" ? item.votes : 0,
      })));
      setCandidatesLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setHasVoted(false);
      return;
    }

    const voteRef = doc(firebaseDb, "votes", uid);
    const unsubscribe = onSnapshot(voteRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as { candidateId?: unknown } | undefined;
        setHasVoted(true);
        setVotedCandidateId(typeof data?.candidateId === "string" ? data.candidateId : null);
      } else {
        setHasVoted(false);
        setVotedCandidateId(null);
      }
    });

    return () => unsubscribe();
  }, [auth]);

  const greeting = useMemo(() => {
    if (!namaPemilih.trim()) {
      return "Waktunya menentukan masa depan Himpunan Informatika.";
    }
    return `${namaPemilih}, pastikan pilihanmu sesuai visi kamu!`;
  }, [namaPemilih]);

  const showInfoAlert = (title: string, message: string) => {
    Alert.alert(title, message, [{ text: "Tutup" }]);
  };

  const handleVote = async (candidate: Candidate, voterName: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      showInfoAlert("Sesi berakhir", "Silakan masuk kembali sebelum memilih.");
      router.replace("/login");
      return;
    }

    setVotingCandidateId(candidate.id);
    try {
      await submitVote({ candidateId: candidate.id, candidateName: candidate.nickname, voterName });
      setHasVoted(true);
      setVotedCandidateId(candidate.id);
      showInfoAlert(
        "Terima kasih!",
        `${voterName}, kamu telah memilih ${candidate.nickname}. Suara kamu tercatat dengan aman.`,
      );
    } catch (error) {
      let message = "Gagal mencatat suara. Silakan coba lagi.";
      if (error instanceof Error) {
        if (error.message === "already-voted") {
          message = "Suara kamu sudah tercatat sebelumnya.";
          setHasVoted(true);
        } else if (error.message === "candidate-not-found") {
          message = "Data kandidat tidak ditemukan. Muat ulang aplikasi.";
        }
      }
      showInfoAlert("Gagal", message);
    } finally {
      setVotingCandidateId(null);
    }
  };

  const confirmVote = (candidate: Candidate) => {
    const voterName = namaPemilih.trim();
    if (!voterName) {
      showInfoAlert("Peringatan", "Silakan isi nama kamu sebelum memilih!");
      return;
    }

    if (hasVoted) {
      const chosenCandidate = votedCandidateId
        ? candidates.find((item) => item.id === votedCandidateId)
        : null;
      const chosenName = chosenCandidate?.nickname ?? "kandidat pilihanmu";
      showInfoAlert("Informasi", `Suara kamu sudah tercatat untuk ${chosenName}. Terima kasih!`);
      return;
    }

    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ["Batal", `Ya, pilih ${candidate.nickname}`],
          cancelButtonIndex: 0,
          destructiveButtonIndex: 1,
          title: "Konfirmasi Pilihan",
        },
        (index) => {
          if (index === 1) {
            void handleVote(candidate, voterName);
          }
        },
      );
      return;
    }

    Alert.alert(
      "Konfirmasi Pilihan",
      `Apakah kamu yakin memilih ${candidate.nickname} sebagai Ketua Himpunan?`,
      [
        { text: "Kembali", style: "cancel" },
        {
          text: "Ya, sudah yakin",
          onPress: () => {
            void handleVote(candidate, voterName);
          },
        },
      ],
    );
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.warn("Gagal keluar dari akun", error);
    } finally {
      setNamaPemilih("");
      router.replace("/login");
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      <View pointerEvents="none" style={styles.backgroundDecor}>
        <View style={[styles.blob, styles.blobBlue]} />
        <View style={[styles.blob, styles.blobPurple]} />
        <View style={[styles.blob, styles.blobPink]} />
      </View>
      <SafeAreaView
        style={[styles.safeArea, { paddingTop: Math.max(insets.top, 24) }]}
        edges={["top", "left", "right"]}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerCard}>
            <View style={styles.headerTop}>
              <View style={styles.headerIconWrapper}>
                <Feather name="award" size={28} color="#f8fafc" />
              </View>
              <Pressable
                onPress={handleLogout}
                style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutButtonPressed]}
              >
                <Feather name="log-out" size={16} color="#0f172a" />
                <Text style={styles.logoutText}>Keluar</Text>
              </Pressable>
            </View>
            <Text style={styles.headerTitle}>Pemilihan Ketua Himpunan Informatika</Text>
            <Text style={styles.headerSubtitle}>{greeting}</Text>
          </View>

          <View style={styles.identityCard}>
            <Text style={styles.identityTitle}>Data Pemilih</Text>
            <Text style={styles.identitySubtitle}>
              Isi nama lengkap kamu agar suara dapat diverifikasi.
            </Text>
            <View style={styles.inputWrapper}>
              <Feather name="user" size={18} color="#94a3b8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={namaPemilih}
                onChangeText={setNamaPemilih}
                placeholder="Nama Lengkap"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Kenali Kandidat</Text>
            <Text style={styles.sectionSubtitle}>
              Pelajari visi, program, dan karakter tiap pasangan sebelum memilih.
            </Text>
          </View>

          {candidatesLoading && (
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>Memuat daftar kandidat...</Text>
            </View>
          )}

          {!candidatesLoading && candidates.length === 0 && (
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>Belum ada kandidat terdaftar.</Text>
            </View>
          )}

          {candidates.map((candidate) => {
            const [primaryColor, accentColor] = candidate.gradient;
            return (
              <View key={candidate.id} style={[styles.cardShadow, { shadowColor: accentColor }]}>
                <View
                  style={[styles.candidateCard, { backgroundColor: primaryColor, borderColor: `${accentColor}40` }]}
                >
                  <View style={styles.gradientOverlay} />
                  <View style={styles.cardHeader}>
                    <Image source={{ uri: candidate.image }} style={styles.candidateImage} />
                    <View style={styles.cardTitleWrapper}>
                      <Text style={styles.candidateName}>{candidate.name}</Text>
                      <Text style={styles.candidateProgram}>{candidate.program}</Text>
                    </View>
                  </View>
                  <Text style={styles.candidateSlogan}>
                    “{candidate.slogan}”
                  </Text>
                  {hasVoted && candidate.id === votedCandidateId && (
                    <View style={styles.voteBadge}>
                      <Feather name="check" size={12} color="#0f172a" />
                      <Text style={styles.voteBadgeText}>Pilihanmu</Text>
                    </View>
                  )}
                  <View style={styles.pillRow}>
                    {candidate.initiatives.map((item) => (
                      <View key={item} style={styles.pill}>
                        <Feather name="check" size={14} color="#f1f5f9" />
                        <Text style={styles.pillText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.voteStats}>
                    <Feather name="bar-chart-2" size={16} color="#e2e8f0" />
                    <Text style={styles.voteStatsText}>{candidate.votes} suara</Text>
                  </View>
                  <Pressable
                    onPress={() => confirmVote(candidate)}
                    disabled={hasVoted || votingCandidateId === candidate.id}
                    style={({ pressed }) => [
                      styles.voteButton,
                      pressed && styles.voteButtonPressed,
                      (hasVoted || votingCandidateId === candidate.id) && styles.voteButtonDisabled,
                    ]}
                  >
                    <View style={styles.voteButtonContent}>
                      <Text style={styles.voteButtonText}>
                        {hasVoted
                          ? candidate.id === votedCandidateId
                            ? "Suara kamu tercatat di sini"
                            : "Suara kamu sudah tercatat"
                          : votingCandidateId === candidate.id
                            ? "Menyimpan..."
                            : `Pilih ${candidate.nickname}`}
                      </Text>
                      {hasVoted ? (
                        <Feather
                          name={candidate.id === votedCandidateId ? "check-circle" : "lock"}
                          size={20}
                          color="#0f172a"
                        />
                      ) : votingCandidateId === candidate.id ? (
                        <ActivityIndicator color="#0f172a" />
                      ) : (
                        <Feather name="arrow-right-circle" size={20} color="#0f172a" />
                      )}
                    </View>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <Text style={styles.footer}>
            2025 © Himpunan Mahasiswa Informatika • Suara kamu menentukan arah organisasi.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48,
    paddingTop: 16,
    gap: 24,
  },
  backgroundDecor: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  loadingCard: {
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  loadingText: {
    color: "#cbd5f5",
    fontSize: 15,
    textAlign: "center",
  },
  blob: {
    position: "absolute",
    borderRadius: 999,
    transform: [{ rotate: "12deg" }],
  },
  blobBlue: {
    width: 280,
    height: 280,
    backgroundColor: "rgba(59, 130, 246, 0.35)",
    top: -100,
    left: -60,
  },
  blobPurple: {
    width: 320,
    height: 320,
    backgroundColor: "rgba(129, 140, 248, 0.28)",
    top: -40,
    right: -120,
  },
  blobPink: {
    width: 260,
    height: 260,
    backgroundColor: "rgba(244, 114, 182, 0.22)",
    bottom: -120,
    right: -40,
  },
  headerCard: {
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    borderRadius: 24,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerIconWrapper: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(30, 64, 175, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#f8fafc",
  },
  headerSubtitle: {
    fontSize: 15,
    color: "#cbd5f5",
    lineHeight: 22,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f8fafc",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  logoutButtonPressed: {
    opacity: 0.85,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0f172a",
  },
  identityCard: {
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    borderRadius: 24,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  identityTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#e2e8f0",
  },
  identitySubtitle: {
    fontSize: 14,
    color: "#cbd5f5",
    lineHeight: 20,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 16,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.4)",
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: "#f8fafc",
  },
  sectionHeader: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#f1f5f9",
  },
  sectionSubtitle: {
    fontSize: 14,
    color: "#dbeafe",
    lineHeight: 20,
  },
  cardShadow: {
    borderRadius: 28,
    shadowColor: "#0f172a",
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 12,
  },
  candidateCard: {
    padding: 20,
    gap: 14,
    borderRadius: 28,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
  },
  gradientOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(15, 23, 42, 0.15)",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  candidateImage: {
    width: 64,
    height: 64,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "rgba(248, 250, 252, 0.7)",
  },
  cardTitleWrapper: {
    flex: 1,
    gap: 4,
  },
  candidateName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#f8fafc",
  },
  candidateProgram: {
    fontSize: 14,
    color: "#e0f2fe",
  },
  candidateSlogan: {
    fontSize: 16,
    fontStyle: "italic",
    color: "#fef2f2",
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15, 23, 42, 0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 13,
    color: "#f8fafc",
  },
  voteStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    marginBottom: 4,
  },
  voteStatsText: {
    fontSize: 14,
    color: "#f8fafc",
    fontWeight: "600",
  },
  voteBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(248, 250, 252, 0.9)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 8,
  },
  voteBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  voteButton: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f8fafc",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  voteButtonPressed: {
    opacity: 0.85,
  },
  voteButtonDisabled: {
    opacity: 0.7,
  },
  voteButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flex: 1,
  },
  voteButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  footer: {
    textAlign: "center",
    fontSize: 13,
    color: "#cbd5f5",
    marginTop: 8,
    lineHeight: 18,
  },
});