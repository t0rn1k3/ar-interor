import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface ModalWithFooterProps {
  isVisible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footerButtons: {
    text: string;
    onPress: () => void;
    variant: 'primary' | 'secondary';
  }[];
}

const ModalWithFooter: React.FC<ModalWithFooterProps> = ({
  isVisible,
  onClose,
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
        {children}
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: SPACING.md,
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

export default ModalWithFooter;