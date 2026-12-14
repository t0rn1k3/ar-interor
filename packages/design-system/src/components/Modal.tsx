import React from 'react';
import {
  Modal as RNModal,
  Pressable,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

export interface ModalProps {
  isVisible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Renders the built-in "Close" button above the content. */
  showCloseButton?: boolean;
}

const Modal: React.FC<ModalProps> = ({
  isVisible,
  onClose,
  children,
  showCloseButton = true,
}) => {
  return (
    <RNModal
      visible={isVisible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* The backdrop is a sibling of the content, so only taps outside the
            modal close it; taps inside never reach this handler. */}
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.modalContainer, SHADOWS.medium]}>
          {showCloseButton && (
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          )}
          {children}
        </View>
      </View>
    </RNModal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    backgroundColor: COLORS.backdrop,
  },
  modalContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    padding: SPACING.lg,
    width: '80%',
    maxHeight: '80%',
    justifyContent: 'flex-start',
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  closeButtonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
});

export default Modal;
