import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';
import Modal from './Modal';

export interface ModalFooterButton {
  text: string;
  onPress: () => void;
  variant: 'primary' | 'secondary';
}

interface ModalFooterProps {
  buttons: ModalFooterButton[];
}

export const ModalFooter: React.FC<ModalFooterProps> = ({ buttons }) => {
  return (
    <View style={styles.footer}>
      {buttons.map((button) => {
        const isPrimary = button.variant === 'primary';
        return (
          <TouchableOpacity
            key={button.text}
            style={[
              styles.footerButton,
              isPrimary ? styles.primaryButton : styles.secondaryButton,
            ]}
            onPress={button.onPress}
          >
            <Text
              style={[
                styles.footerButtonText,
                isPrimary ? styles.primaryText : styles.secondaryText,
              ]}
            >
              {button.text}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

interface ModalWithFooterProps {
  isVisible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footerButtons: ModalFooterButton[];
}

const ModalWithFooter: React.FC<ModalWithFooterProps> = ({
  isVisible,
  onClose,
  children,
  footerButtons,
}) => {
  return (
    <Modal isVisible={isVisible} onClose={onClose} showCloseButton={false}>
      {children}
      <ModalFooter buttons={footerButtons} />
    </Modal>
  );
};

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: SPACING.md,
  },
  footerButton: {
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    paddingHorizontal: SPACING.lg,
    marginLeft: SPACING.sm,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
  },
  secondaryButton: {
    backgroundColor: COLORS.surfaceBorder,
  },
  footerButtonText: {
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
  primaryText: {
    color: COLORS.surface,
  },
  secondaryText: {
    color: COLORS.textPrimary,
  },
});

export default ModalWithFooter;
