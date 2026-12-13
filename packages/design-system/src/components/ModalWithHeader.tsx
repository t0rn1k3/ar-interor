import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface ModalWithHeaderProps {
  isVisible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footerButtons: {
    text: string;
    onPress: () => void;
    variant: 'primary' | 'secondary';
  }[];
}

const ModalWithHeader: React.FC<ModalWithHeaderProps> = ({
  isVisible,
  onClose,
  title,
  children,
  footerButtons,
}) => {
  if (!isVisible) return null;

  return (
    <View style={styles.backdrop} onTouchEnd={onClose}>
      <View
        style={[
          styles.modalContainer,
          {
            shadowColor: COLORS.textPrimary,
            ...SHADOWS.medium,
          },
        ]}
      >
        <View style={styles.header}>
          <Text style={styles.title}>{title}>
          </Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
          >
            <Text style={styles.closeButtonText}>Close>
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.content}>
          {children}
        </View>
        <View style={styles.footer}>
          {footerButtons.map((button, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.footerButton,
                {
                  backgroundColor:
                    button.variant === 'primary' 
                      ? COLORS.primary
                      : COLORS.surfaceBorder,
                },
              ]}
              onPress={button.onPress}
            >
              <Text style={styles.footerButtonText}>{button.text}>
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    padding: SPACING.lg,
    width: '80%',
    maxHeight: '80%',
    justifyContent: 'flex-start',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontFamily: 'SystemBold',
  },
  closeButton: {
    padding: SPACING.xs,
  },
  closeButtonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'SystemBold',
  },
  content: {
    marginBottom: SPACING.md,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  footerButton: {
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    paddingHorizontal: SPACING.lg,
    marginHorizontal: SPACING.xs,
  },
  footerButtonText: {
    color:
      button.variant === 'primary' 
        ? COLORS.surface
        : COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'SystemBold',
  },
});

export default ModalWithHeader;