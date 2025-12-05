import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

export default function IndexRedirect() {
	const router = useRouter();

	useFocusEffect(
		useCallback(() => {
			router.replace("/login");
		}, [router]),
	);

	return (
		<View style={styles.container}>
			<ActivityIndicator size="large" color="#38bdf8" />
			<Text style={styles.label}>Memuat halaman...</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#0f172a",
		gap: 12,
	},
	label: {
		color: "#e2e8f0",
		fontSize: 14,
	},
});
