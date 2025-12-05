import { Feather } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors } from "@/constants/theme";
import { firebaseAuth } from "@/lib/firebase";
import { seedCandidatesIfNeeded } from "@/lib/seed";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";

const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  "auth/email-already-in-use": "Email sudah terdaftar. Silakan masuk.",
  "auth/invalid-email": "Format email tidak valid.",
  "auth/invalid-credential": "Email atau kata sandi salah.",
  "auth/user-not-found": "Akun tidak ditemukan. Coba daftar terlebih dahulu.",
  "auth/wrong-password": "Kata sandi yang kamu masukkan salah.",
  "auth/weak-password": "Minimal 6 karakter untuk kata sandi.",
};

function getFriendlyErrorMessage(error: unknown): string {
  if (typeof error === "object" && error && "code" in error) {
    const code = String((error as { code?: string }).code);
    if (code in FIREBASE_ERROR_MESSAGES) {
      return FIREBASE_ERROR_MESSAGES[code];
    }
  }

  return "Terjadi kesalahan tak terduga. Silakan coba lagi.";
}

const LOGO_URI = "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=140&q=80";

type AuthMode = "login" | "register";

type FormState = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

const INITIAL_FORM: FormState = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<AuthMode>("login");
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const auth = firebaseAuth;

  const headline = useMemo(() => {
    if (mode === "login") {
      return "Selamat datang";
    }
    return "Bergabunglah bersama kami";
  }, [mode]);

  const subTitle = useMemo(() => {
    if (mode === "login") {
      return "Masuk untuk mulai berpartisipasi dalam pemilihan.";
    }
    return "Daftar akun baru untuk ikut menentukan pemimpin himpunan.";
  }, [mode]);

  const handleChange = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    const trimmedEmail = form.email.trim();
    const trimmedPassword = form.password.trim();
    setError(null);

    if (loading) {
      return;
    }

    if (!trimmedEmail || !trimmedPassword) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }

    if (mode === "register") {
      const trimmedName = form.name.trim();
      if (!trimmedName) {
        setError("Nama lengkap tidak boleh kosong saat registrasi.");
        return;
      }

      if (trimmedPassword.length < 6) {
        setError("Minimal 6 karakter untuk kata sandi.");
        return;
      }

      if (trimmedPassword !== form.confirmPassword.trim()) {
        setError("Konfirmasi kata sandi belum cocok.");
        return;
      }
    }

    try {
      setLoading(true);
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
      } else {
        const trimmedName = form.name.trim();
        const credentials = await createUserWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
        if (credentials.user && trimmedName) {
          await updateProfile(credentials.user, { displayName: trimmedName });
        }
      }

      try {
        await seedCandidatesIfNeeded();
      } catch (seedError) {
        console.warn("Gagal melakukan seeding kandidat", seedError);
      }
      setForm(INITIAL_FORM);
      router.replace("/(tabs)");
    } catch (err: unknown) {
      const message = getFriendlyErrorMessage(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    if (loading) {
      return;
    }
    setMode((prev) => (prev === "login" ? "register" : "login"));
    setForm(INITIAL_FORM);
    setError(null);
  };

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.backgroundDecor}>
        <View style={[styles.blob, styles.blobIndigo]} />
        <View style={[styles.blob, styles.blobPurple]} />
        <View style={[styles.blob, styles.blobBlue]} />
      </View>
      <SafeAreaView
        style={[styles.safeArea, { paddingTop: Math.max(insets.top, 24) }]}
        edges={["top", "left", "right"]}
      >
        <KeyboardAvoidingView
          style={styles.content}
          behavior={Platform.select({ ios: "padding", android: undefined })}
        >
          <View style={styles.header}>
            <View style={styles.logoWrapper}>
              <Image source={{ uri: LOGO_URI }} style={styles.logo} />
            </View>
            <Text style={styles.title}>{headline}</Text>
            <Text style={styles.subtitle}>{subTitle}</Text>
          </View>

          {mode === "register" && (
            <View style={styles.formGroup}>
              <Text style={styles.label}>Nama Lengkap</Text>
              <TextInput
                style={styles.input}
                placeholder="Masukkan nama kamu"
                placeholderTextColor="#9ca3af"
                value={form.name}
                onChangeText={(value) => handleChange("name", value)}
              />
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.label}>Email Himpunan</Text>
            <TextInput
              style={styles.input}
              placeholder="contoh: nama@inforama.ac.id"
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor="#9ca3af"
              value={form.email}
              onChangeText={(value) => handleChange("email", value)}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Kata Sandi</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••"
              placeholderTextColor="#9ca3af"
              secureTextEntry
              value={form.password}
              onChangeText={(value) => handleChange("password", value)}
            />
          </View>

          {mode === "register" && (
            <View style={styles.formGroup}>
              <Text style={styles.label}>Konfirmasi Kata Sandi</Text>
              <TextInput
                style={styles.input}
                placeholder="Ulangi kata sandi"
                placeholderTextColor="#9ca3af"
                secureTextEntry
                value={form.confirmPassword}
                onChangeText={(value) => handleChange("confirmPassword", value)}
              />
            </View>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              (pressed || loading) && styles.primaryButtonPressed,
              loading && styles.primaryButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <View style={styles.primaryButtonContent}>
              {loading ? (
                <ActivityIndicator color="#0f172a" />
              ) : null}
              <Text style={styles.primaryButtonText}>
                {loading
                  ? "Memproses..."
                  : mode === "login"
                    ? "Masuk Sekarang"
                    : "Daftar dan Lanjutkan"}
              </Text>
            </View>
          </Pressable>

          <Pressable onPress={toggleMode} style={styles.secondaryButton}>
            <View style={styles.secondaryPrompt}>
              <Feather name="shuffle" size={16} color="#dbeafe" />
              <Text style={styles.secondaryText}>
                {mode === "login"
                  ? "Belum punya akun? Daftar di sini"
                  : "Sudah punya akun? Masuk sekarang"}
              </Text>
            </View>
          </Pressable>

          <View style={styles.disclaimer}>
            <Text style={styles.disclaimerText}>
              Dengan melanjutkan, kamu menyetujui tata tertib pemilihan dan penggunaan data sesuai
              kebijakan Himpunan Informatika.
            </Text>
            <Link href="https://example.com" style={styles.link}>
              Baca ketentuan lengkap
            </Link>
          </View>
        </KeyboardAvoidingView>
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
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 32,
    justifyContent: "center",
    gap: 20,
  },
  backgroundDecor: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  blob: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.9,
  },
  blobIndigo: {
    width: 320,
    height: 320,
    backgroundColor: "rgba(79, 70, 229, 0.35)",
    top: -120,
    right: -100,
  },
  blobPurple: {
    width: 280,
    height: 280,
    backgroundColor: "rgba(168, 85, 247, 0.28)",
    top: 60,
    left: -80,
  },
  blobBlue: {
    width: 300,
    height: 300,
    backgroundColor: "rgba(59, 130, 246, 0.22)",
    bottom: -120,
    right: -40,
  },
  header: {
    alignItems: "center",
    gap: 12,
  },
  logoWrapper: {
    width: 72,
    height: 72,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(241, 245, 249, 0.25)",
    overflow: "hidden",
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.dark.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: "#cbd5f5",
    textAlign: "center",
  },
  formGroup: {
    gap: 8,
  },
  label: {
    color: "#e2e8f0",
    fontSize: 14,
    fontWeight: "600",
  },
  input: {
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.45)",
    paddingHorizontal: 18,
    paddingVertical: 14,
    color: Colors.dark.text,
    fontSize: 16,
  },
  errorText: {
    color: "#fca5a5",
    fontSize: 14,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: Colors.dark.tint,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
  },
  primaryButtonPressed: {
    opacity: 0.9,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryButtonText: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    alignItems: "center",
  },
  secondaryPrompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  secondaryText: {
    color: "#dbeafe",
    fontSize: 14,
  },
  disclaimer: {
    marginTop: 12,
    alignItems: "center",
    gap: 4,
  },
  disclaimerText: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  link: {
    color: Colors.dark.tint,
    fontSize: 12,
  },
});
