import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { COLORS, SPACING, RADIUS, SHADOWS } from "../theme";

interface AlertProps {
  message: string;
  onConfirm: () => void;
  confirmText?: string;
}

const Alert: React.FC<AlertProps> = ({
  message,
  onConfirm,
  confirmText = "OK",
}) => {
  return (
    <View style={styles.backdrop}>
      <View
        style={[
          styles.alertContainer,
          {
            ...SHADOWS.medium,
          },
        ]}
      >
        <Text style={styles.message}>{message}</Text>
        <TouchableOpacity style={styles.confirmButton} onPress={onConfirm}>
          <Text style={styles.confirmButtonText}>{confirmText}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  alertContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    padding: SPACING.lg,
    width: "80%",
    justifyContent: "center",
    alignItems: "center",
  },
  message: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: "SystemBold",
    textAlign: "center",
    marginBottom: SPACING.md,
  },
  confirmButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  confirmButtonText: {
    color: COLORS.surface,
    fontSize: 16,
    fontFamily: "SystemBold",
  },
});

export default Alert;
